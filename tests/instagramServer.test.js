import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { localDevelopmentServer } from "../server/localDevelopmentServer.js";

test("HTTP: OAuth exige gestor, callback vinculado, conteúdo público opt-in e site publicado", async () => {
  const directory = await mkdtemp(join(tmpdir(), "orbita-ig-server-")),
    handlers = [];
  let calls = 0;
  const instagramApi = async (c, path, params) => {
    calls++;
    if (path === "oauth/access_token")
      return { access_token: "private-token-ig" };
    if (path === "me/accounts")
      return {
        data: [
          {
            id: "100",
            name: "Play Facebook",
            access_token: "private-page-token",
            instagram_business_account: { id: "200", username: "playbebidas" },
          },
        ],
      };
    return {
      data: path.endsWith("/media")
        ? [
            {
              id: "301",
              caption: "Post de teste",
              media_type: "IMAGE",
              media_url: "https://scontent.cdninstagram.com/test.jpg",
              permalink: "https://www.instagram.com/p/test/",
              timestamp: new Date().toISOString(),
            },
          ]
        : [],
    };
  };
  localDevelopmentServer({
    directory,
    instagramConfig: {
      appId: "12345",
      appSecret: "test-secret",
      version: "v25.0",
      redirectUri: "http://localhost:5173/__orbita-instagram/callback",
    },
    instagramApi,
  }).configureServer({
    middlewares: { use: (prefix, fn) => handlers.push({ prefix, fn }) },
  });
  const server = http.createServer((req, res) => {
    const h = handlers.find(
      (h) =>
        req.url.split("?")[0].startsWith(h.prefix + "/") ||
        req.url === h.prefix,
    );
    if (!h) {
      res.statusCode = 404;
      res.end();
      return;
    }
    req.url = req.url.slice(h.prefix.length) || "/";
    h.fn(req, res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const client = () => {
    const cookies = new Map();
    async function request(path, options = {}) {
      const response = await fetch(origin + path, {
        ...options,
        redirect: "manual",
        headers: {
          ...options.headers,
          Cookie: [...cookies].map(([k, v]) => k + "=" + v).join("; "),
        },
      });
      for (const value of response.headers.getSetCookie()) {
        const [pair] = value.split(";"),
          index = pair.indexOf("=");
        cookies.set(pair.slice(0, index), pair.slice(index + 1));
      }
      return response;
    }
    return {
      request,
      async rpc(method, ...args) {
        const res = await request("/__orbita", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ method, args }),
        });
        const data = await res.json();
        if (!res.ok) throw Error(data.error);
        return data;
      },
    };
  };
  try {
    const owner = client(),
      anonymous = client(),
      seller = client();
    await owner.rpc("registerOwner", {
      name: "Dono teste",
      email: "igserver@example.com",
      password: "OwnerTeste123!",
      companyName: "Play teste",
    });
    const tid = (await owner.rpc("memberships"))[0].id;
    const otherOwner = client();
    await otherOwner.rpc("registerOwner", {
      name: "Outro dono",
      email: "other-ig@example.com",
      password: "OtherTeste123!",
      companyName: "Outra loja",
    });
    await assert.rejects(() => otherOwner.rpc("instagramStatus", tid));
    await owner.rpc("command", tid, "employee", {
      name: "Vendedor",
      username: "vendedor",
      role: "seller",
      permissions: ["sales.create"],
      active: true,
      password: "SellerTeste123!",
    });
    await seller.rpc("login", "vendedor", "SellerTeste123!", {
      tenantId: tid,
      method: "username",
    });
    for (const c of [seller, anonymous])
      await assert.rejects(() => c.rpc("instagramStart", tid));
    assert.equal(calls, 0);
    const start = await owner.rpc("instagramStart", tid),
      state = new URL(start.url).searchParams.get("state");
    const bad = await anonymous.request(
      "/__orbita-instagram/callback?code=x&state=" + state,
    );
    assert.equal(bad.status, 400);
    assert.equal(calls, 0);
    const done = await owner.request(
      "/__orbita-instagram/callback?code=x&state=" + state,
    );
    assert.equal(done.status, 303);
    const status = await owner.rpc("instagramStatus", tid);
    assert.equal(status.candidates.length, 1);
    assert.doesNotMatch(
      JSON.stringify(status),
      /private-token|private-page-token|test-secret/,
    );
    await owner.rpc("instagramSelect", tid, "100");
    await owner.rpc("instagramPreferences", tid, {
      publishPosts: true,
      autoPosts: true,
    });
    const tenant = (await owner.rpc("publicTenants")).find((t) => t.id === tid),
      path = tenant.path.replace(/login$/, "home");
    assert.equal(await anonymous.rpc("publicStore", path), null);
    await owner.rpc("command", tid, "websiteSettings", {
      enabled: true,
      headline: "Loja publicada",
      socials: [],
      posts: [],
    });
    const publicStore = await anonymous.rpc("publicStore", path);
    assert.equal(publicStore.instagram.posts.length, 1);
    assert.doesNotMatch(
      JSON.stringify(publicStore),
      /private-token|private-page-token|test-secret/,
    );
    assert.doesNotMatch(
      await readFile(join(directory, "workspace.json"), "utf8"),
      /private-token|private-page-token|test-secret/,
    );
    assert.doesNotMatch(
      JSON.stringify(await owner.rpc("exportBackup", tid)),
      /private-token|private-page-token|test-secret/,
    );
    await owner.rpc("instagramDisconnect", tid);
    assert.equal(
      (await anonymous.rpc("publicStore", path)).instagram.posts.length,
      0,
    );
    const second = await owner.rpc("instagramStart", tid);
    await owner.rpc("logout");
    const expired = await owner.request(
      "/__orbita-instagram/callback?code=x&state=" +
        new URL(second.url).searchParams.get("state"),
    );
    assert.equal(expired.status, 400);
  } finally {
    await new Promise((r) => server.close(r));
    await rm(directory, { recursive: true, force: true });
  }
});
