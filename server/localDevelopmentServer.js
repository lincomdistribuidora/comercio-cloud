// Sessões locais independentes para o aplicativo de vendas e o painel.
function localSessionToken(req, seller = req.headers["x-orbita-session"] === "seller") {
  const name = seller ? "orbita_seller" : "orbita_local";
  return new RegExp("(?:^|; )" + name + "=([a-f0-9]+)").exec(req.headers.cookie || "")?.[1];
}

import { createInstagramConnection } from "./instagramConnection.js";
import { inspectLink } from "./linkInspection.js";
import { menuImageLinked, publicMenuImage } from "../src/domain/menus.js";
import { readFile, mkdir, writeFile, rename } from "node:fs/promises";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { createDemoRepository } from "../src/infrastructure/demoRepository.js";

/** Servidor exclusivo do Vite dev, limitado ao computador local. */
export function localDevelopmentServer({
  directory = resolve(".orbita-local"),
  instagramConfig = {},
  instagramApi,
} = {}) {
  const sessions = new Map();
  const instagram = createInstagramConnection({
    directory,
    config: instagramConfig,
    ...(instagramApi ? { api: instagramApi } : {}),
  });
  const instagramMethods = new Set([
    "instagramStatus",
    "instagramStart",
    "instagramSelect",
    "instagramSync",
    "instagramPreferences",
    "instagramDisconnect",
  ]);
  let queue = Promise.resolve();
  const allowed = new Set([
    "publicTenants",
    "publicStore",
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
    "assertWebsiteAccess",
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
      server.middlewares.use("/__orbita-instagram", (req, res) => {
        const run = async () => {
          res.setHeader("Cache-Control", "no-store");
          res.setHeader("Referrer-Policy", "no-referrer");
          try {
            if (
              !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
                req.socket.remoteAddress,
              ) ||
              req.method !== "GET"
            )
              throw Error("Requisição inválida.");
            const u = new URL(req.url, "http://localhost");
            if (u.pathname !== "/callback") throw Error("Retorno inválido.");
            const bind = /(?:^|; )orbita_instagram=([a-f0-9]+)/.exec(
              req.headers.cookie || "",
            )?.[1];
            await instagram.callback({
              state: u.searchParams.get("state"),
              code: u.searchParams.get("code"),
              error: u.searchParams.get("error"),
              bind,
              authorize: async (pending) => {
                const user = sessions.get(pending.session);
                if (!user || user.uid !== pending.userId)
                  throw Error(
                    "Sua sessão mudou. Entre novamente e conecte a conta.",
                  );
                const state = await readState();
                const repo = createDemoRepository({
                  getItem: () => JSON.stringify({ ...state, user }),
                });
                await repo.assertWebsiteAccess(pending.tenantId);
              },
            });
            res.setHeader(
              "Set-Cookie",
              "orbita_instagram=; HttpOnly; SameSite=Lax; Path=/__orbita-instagram; Max-Age=0",
            );
            res.statusCode = 303;
            res.setHeader(
              "Location",
              new URL(instagramConfig.redirectUri).origin + "/#/app",
            );
            res.end();
          } catch {
            res.statusCode = 400;
            res.setHeader("Content-Type", "text/plain; charset=utf-8");
            res.end(
              "Não foi possível concluir a conexão. Volte ao Órbita, confira o aviso na seção Instagram e tente novamente.",
            );
          }
        };
        queue = queue.then(run, run);
      });
      server.middlewares.use("/__orbita-media", (req, res) => {
        const run = async () => {
          try {
            if (
              !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
                req.socket.remoteAddress,
              )
            )
              throw Error("Somente local.");
            const match = /^\/([a-zA-Z0-9-]{1,80})\/([a-f0-9-]{36})$/.exec(
              req.url?.split("?")[0] || "",
            );
            if (!match) throw Error("Imagem inválida.");
            const [, tenantId, imageId] = match;
            const state = await readState(),
              tenant = state?.memberships.find(
                (t) => t.id === tenantId && !t.archived,
              ),
              settings = state?.data[tenantId]?.settings;
            if (
              !tenant ||
              (settings?.logoId !== imageId &&
                !menuImageLinked(state.data[tenantId], imageId))
            )
              throw Error("Imagem indisponível.");
            const folder = resolve(directory, "media", tenantId),
              filename = resolve(folder, imageId);
            const mime = (bytes) =>
              bytes
                .subarray(0, 8)
                .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
                ? "image/png"
                : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
                  ? "image/jpeg"
                  : bytes.toString("ascii", 0, 4) === "RIFF" &&
                      bytes.toString("ascii", 8, 12) === "WEBP"
                    ? "image/webp"
                    : null;
            if (req.method === "POST") {
              if (
                req.headers.origin &&
                req.headers.origin !== `http://${req.headers.host}` &&
                !(
                  instagramConfig.redirectUri?.startsWith("https://") &&
                  req.headers.origin ===
                    new URL(instagramConfig.redirectUri).origin &&
                  req.headers.host === new URL(instagramConfig.redirectUri).host
                )
              )
                throw Error("Origem inválida.");
              const token = localSessionToken(req, req.headers["x-orbita-session"] === "seller" || new URL(req.url, "http://localhost").searchParams.get("session") === "seller");
              const user = sessions.get(token);
              if (!user) throw Error("Entre na conta da loja.");
              const repo = createDemoRepository({
                getItem: () => JSON.stringify({ ...state, user }),
              });
              const member = (await repo.memberships()).find(
                (t) => t.id === tenantId,
              )?.member;
              if (settings.logoId === imageId)
                await repo.assertLogoAccess(tenantId, true);
              else if (!member || (member.role !== "owner" &&
                !member.permissions.includes("website.manage")))
                throw Error("Sem permissão.");
              let size = 0;
              const chunks = [];
              for await (const chunk of req) {
                size += chunk.length;
                if (size > 5 * 1024 * 1024) throw Error("Logo acima de 5 MB.");
                chunks.push(chunk);
              }
              const bytes = Buffer.concat(chunks),
                type = mime(bytes);
              if (!type || type !== req.headers["content-type"])
                throw Error("Imagem inválida.");
              await mkdir(folder, { recursive: true, mode: 0o700 });
              await writeFile(filename + ".tmp", bytes, { mode: 0o600 });
              await rename(filename + ".tmp", filename);
              res.end("ok");
              return;
            }
            if (req.method !== "GET") throw Error("Imagem indisponível.");
            if (
              settings.publicSite?.enabled !== true ||
              (settings.logoId !== imageId &&
                !publicMenuImage(state.data[tenantId], imageId))
            ) {
              const token = localSessionToken(req, req.headers["x-orbita-session"] === "seller" || new URL(req.url, "http://localhost").searchParams.get("session") === "seller"),
                user = sessions.get(token);
              if (!user) throw Error("Imagem indisponível.");
              const repo = createDemoRepository({
                getItem: () => JSON.stringify({ ...state, user }),
              });
              if (settings.logoId === imageId)
                await repo.assertLogoAccess(tenantId, false, imageId);
              else
                await repo.assertWebsiteAccess(tenantId);
            }
            const bytes = await readFile(filename),
              type = mime(bytes);
            if (!type) throw Error("Imagem inválida.");
            res.setHeader("Content-Type", type);
            res.setHeader("X-Content-Type-Options", "nosniff");
            res.setHeader("Cache-Control", "no-store");
            res.end(bytes);
          } catch {
            res.statusCode = 404;
            res.end("Imagem indisponível.");
          }
        };
        queue = queue.then(run, run);
      });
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
              req.headers.origin !== `http://${req.headers.host}` &&
              !(
                instagramConfig.redirectUri?.startsWith("https://") &&
                req.headers.origin ===
                  new URL(instagramConfig.redirectUri).origin &&
                req.headers.host === new URL(instagramConfig.redirectUri).host
              )
            )
              throw Error("Origem inválida.");
            let body = "";
            for await (const chunk of req) {
              body += chunk;
              if (Buffer.byteLength(body) > 25 * 1024 * 1024)
                throw Error("Arquivo local excede 25 MB.");
            }
            const { method, args = [] } = JSON.parse(body);
            const sellerSession = req.headers["x-orbita-session"] === "seller";
            let token = localSessionToken(req, sellerSession);
            if (!sessions.has(token)) {
              token = randomBytes(32).toString("hex");
              sessions.set(token, null);
              res.setHeader(
                "Set-Cookie",
                `${sellerSession ? "orbita_seller" : "orbita_local"}=${token}; HttpOnly; SameSite=Strict; Path=/`,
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
            if (
              method !== "inspectLink" &&
              !instagramMethods.has(method) &&
              !allowed.has(method)
            )
              throw Error("Operação indisponível.");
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
            let result;
            if (instagramMethods.has(method)) {
              await repository.assertWebsiteAccess(args[0]);
              const tid = args[0];
              if (method === "instagramStatus")
                result = await instagram.status(tid, token);
              if (method === "instagramStart") {
                const start = instagram.start(
                  tid,
                  token,
                  sessions.get(token).uid,
                );
                res.setHeader(
                  "Set-Cookie",
                  `orbita_instagram=${start.bind}; HttpOnly; SameSite=Lax; Path=/__orbita-instagram; Max-Age=600${start.secure ? "; Secure" : ""}`,
                );
                result = { url: start.url };
              }
              if (method === "instagramSelect")
                result = await instagram.select(tid, token, args[1]);
              if (method === "instagramSync")
                result = await instagram.sync(tid);
              if (method === "instagramPreferences")
                result = await instagram.preferences(tid, args[1] || {});
              if (method === "instagramDisconnect")
                result = await instagram.disconnect(tid, token);
            } else if (method === "inspectLink") {
              await repository.assertWebsiteAccess(args[0]);
              result = await inspectLink(args[1]);
            } else {
              result = await repository[method](...args);
              if (method === "publicStore" && result) {
                try {
                  result.instagram = await instagram.public(result.tenantId);
                } catch {
                  result.instagram = { posts: [], stories: [] };
                }
              }
            }
            if (changed) {
              state = JSON.parse(encoded);
              await persist(state);
              if (
                state.user?.uid !== sessions.get(token)?.uid ||
                method === "logout"
              )
                instagram.clearSession(token);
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
