import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { localDevelopmentServer } from "../server/localDevelopmentServer.js";
import { createDemoRepository } from "../src/infrastructure/demoRepository.js";

test("servidor local migra credenciais, compartilha dados e isola sessões", async () => {
  const directory = await mkdtemp(join(tmpdir(), "orbita-test-"));
  let handler, media;
  localDevelopmentServer({ directory }).configureServer({
    middlewares: { use: (path, fn) => { if (path === "/__orbita") handler = fn; if (path === "/__orbita-media") media = fn; } },
  });
  const server = http.createServer((req, res) => {
    if (req.url.startsWith("/__orbita-media/")) {
      req.url = req.url.slice("/__orbita-media".length);
      return media(req, res);
    }
    return handler(req, res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}`;
  const client = () => {
    let cookie = "";
    return async (method, ...args) => {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ method, args }),
      });
      cookie = res.headers.get("set-cookie")?.split(";")[0] || cookie;
      const result = await res.json();
      if (!res.ok) throw Error(result.error);
      return result;
    };
  };
  try {
    let encoded = null;
    const old = createDemoRepository({
      getItem: () => encoded,
      setItem: (_, v) => (encoded = v),
    });
    await old.registerOwner({
      name: "Lincoln",
      email: "loja@example.com",
      password: "OwnerTeste123!",
      companyName: "Play Bebidas",
    });
    const tid = (await old.memberships())[0].id;
    await old.command(tid, "employee", {
      name: "Gabriel",
      username: "gabriel",
      email: "gabriel@example.com",
      role: "seller",
      permissions: ["sales.create"],
      active: true,
      password: "GabrielTeste123!",
    });
    const owner = client(),
      staff = client(),
      stranger = client();
    await owner("migrateBrowser", JSON.parse(encoded));
    assert.equal(await owner("session"), null);
    await owner("login", "loja@example.com", "OwnerTeste123!");
    await staff("login", "gabriel", "GabrielTeste123!", {
      tenantId: tid,
      method: "username",
    });
    assert.equal((await owner("session")).name, "Lincoln");
    assert.equal((await staff("session")).name, "Gabriel");
    const rpc = async (method, args, cookie = "", seller = false) => {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie,
          ...(seller ? { "X-Orbita-Session": "seller" } : {}) },
        body: JSON.stringify({ method, args }),
      });
      assert.equal(response.ok, true);
      return { cookie: response.headers.get("set-cookie")?.split(";")[0] || cookie, data: await response.json() };
    };
    const adminSession = await rpc("login", ["logo@teste.com", "invalid"], "").catch(() => null);
    assert.equal(adminSession, null);
    const adminWindow = await rpc("login", ["loja@example.com", "OwnerTeste123!"]);
    const sellerWindow = await rpc("login", ["gabriel", "GabrielTeste123!", { tenantId:tid, method:"username" }], adminWindow.cookie, true);
    const bothCookies = adminWindow.cookie + "; " + sellerWindow.cookie;
    assert.equal((await rpc("session", [], bothCookies)).data.name, "Lincoln");
    assert.equal((await rpc("session", [], bothCookies, true)).data.name, "Gabriel");
    const logoId = crypto.randomUUID();
    await rpc("command", [tid, "companyLogo", { logoId }], bothCookies);
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a3sAAAAASUVORK5CYII=", "base64");
    const mediaUrl = url + "/__orbita-media/" + tid + "/" + logoId;
    const uploaded = await fetch(mediaUrl, { method:"POST", headers:{ Cookie:bothCookies, "Content-Type":"image/png" }, body:png });
    assert.equal(uploaded.status, 200);
    const viewed = await fetch(mediaUrl + "?session=seller", { headers:{ Cookie:bothCookies } });
    assert.equal(viewed.status, 200);
    assert.equal(viewed.headers.get("content-type"), "image/png");
    assert.equal((await fetch(mediaUrl)).status, 404);
    assert.equal((await fetch(mediaUrl + "?session=seller", { method:"POST", headers:{ Cookie:bothCookies, "Content-Type":"image/png" }, body:png })).status, 404);
    await rpc("logout", [], bothCookies, true);
    assert.equal((await rpc("session", [], bothCookies)).data.name, "Lincoln");
    assert.equal((await rpc("session", [], bothCookies, true)).data, null);

    assert.equal(
      (await stranger("publicTenants")).some((t) => t.id === tid),
      true,
    );
    await assert.rejects(() => stranger("read", tid));
    await assert.rejects(() =>
      stranger("inspectLink", tid, "https://example.com"),
    );
    await assert.rejects(() =>
      staff("inspectLink", tid, "https://example.com"),
    );
    await assert.rejects(
      () => owner("inspectLink", tid, "http://localhost"),
      /HTTPS|https/,
    );
    await assert.rejects(() =>
      staff("command", tid, "settings", { name: "Alterada" }),
    );
    await assert.rejects(
      () => owner("migrateBrowser", JSON.parse(encoded)),
      /já tem dados/,
    );
    await staff("logout");
    assert.equal((await owner("session")).name, "Lincoln");
    assert.equal(
      JSON.parse(await readFile(join(directory, "workspace.json"), "utf8"))
        .user,
      null,
    );
    assert.ok(
      !(await readFile(join(directory, "workspace.json"), "utf8")).includes(
        "OwnerTeste123!",
      ),
    );
  } finally {
    await new Promise((r) => server.close(r));
    await rm(directory, { recursive: true, force: true });
  }
});
