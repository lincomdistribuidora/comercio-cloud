import { readFile, mkdir, writeFile, rename } from "node:fs/promises";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { createDemoRepository } from "../src/infrastructure/demoRepository.js";

/** Servidor exclusivo do Vite dev, limitado ao computador local. */
export function localDevelopmentServer({
  directory = resolve(".orbita-local"),
} = {}) {
  const sessions = new Map();
  let queue = Promise.resolve();
  const allowed = new Set([
    "publicTenants",
    "localSetupRequired",
    "registerOwner",
    "setupLocalAdmin",
    "login",
    "logout",
    "memberships",
    "ownedEstablishments",
    "read",
    "command",
    "platform",
    "assertOwner",
    "assertLogoAccess",
    "assertProductAccess",
    "assertFileAccess",
    "exportBackup",
    "resetPassword",
  ]);
  const file = resolve(directory, "workspace.json");
  async function readState() {
    try {
      return JSON.parse(await readFile(file, "utf8"));
    } catch (e) {
      if (e.code === "ENOENT") return null;
      throw e;
    }
  }
  async function persist(state) {
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await writeFile(file + ".tmp", JSON.stringify({ ...state, user: null }), {
      mode: 0o600,
    });
    await rename(file + ".tmp", file);
  }
  return {
    name: "orbita-local-development",
    apply: "serve",
    config() {
      return {
        server: {
          fs: {
            deny: [
              "**/.orbita-local/**",
              "**/.env",
              "**/.env.*",
              "**/*.{crt,pem}",
              "**/.git/**",
            ],
          },
        },
      };
    },
    configureServer(server) {
      server.middlewares.use("/__orbita", (req, res) => {
        const run = async () => {
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          try {
            if (
              !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
                req.socket.remoteAddress,
              )
            )
              throw Error("Servidor local disponível apenas neste computador.");
            if (
              req.method !== "POST" ||
              req.headers["content-type"] !== "application/json"
            )
              throw Error("Requisição inválida.");
            if (
              req.headers.origin &&
              req.headers.origin !== `http://${req.headers.host}`
            )
              throw Error("Origem inválida.");
            let body = "";
            for await (const chunk of req) {
              body += chunk;
              if (Buffer.byteLength(body) > 25 * 1024 * 1024)
                throw Error("Arquivo local excede 25 MB.");
            }
            const { method, args = [] } = JSON.parse(body);
            let token = /(?:^|; )orbita_local=([a-f0-9]+)/.exec(
              req.headers.cookie || "",
            )?.[1];
            if (!sessions.has(token)) {
              token = randomBytes(32).toString("hex");
              sessions.set(token, null);
              res.setHeader(
                "Set-Cookie",
                `orbita_local=${token}; HttpOnly; SameSite=Strict; Path=/`,
              );
            }
            let state = await readState();
            if (method === "migrationStatus") {
              res.end(JSON.stringify({ empty: !state }));
              return;
            }
            if (method === "migrateBrowser") {
              if (state)
                throw Error(
                  "Este servidor já tem dados. Nenhum cadastro foi substituído.",
                );
              const candidate = args[0];
              if (
                !candidate ||
                candidate.schemaVersion !== 3 ||
                !Array.isArray(candidate.memberships) ||
                !candidate.data ||
                !candidate.credentials ||
                !candidate.memberships.length
              )
                throw Error("Base local inválida.");
              await persist(candidate);
              res.end("true");
              return;
            }
            if (method === "session") {
              res.end(JSON.stringify(sessions.get(token)));
              return;
            }
            if (!allowed.has(method)) throw Error("Operação indisponível.");
            let encoded = state
              ? JSON.stringify({ ...state, user: sessions.get(token) })
              : null;
            let changed = false;
            const repository = createDemoRepository({
              getItem: () => encoded,
              setItem: (_, value) => {
                encoded = value;
                changed = true;
              },
            });
            const result = await repository[method](...args);
            if (changed) {
              state = JSON.parse(encoded);
              await persist(state);
              sessions.set(token, state.user);
            }
            res.end(JSON.stringify(result ?? null));
          } catch (e) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: e.message }));
          }
        };
        queue = queue.then(run, run);
      });
    },
  };
}
