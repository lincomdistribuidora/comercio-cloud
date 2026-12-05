import test from "node:test";
import assert from "node:assert/strict";
import {
  createInstagramService,
  tokenCipher,
  unifiedConfig,
} from "../src/instagram/service.js";
import { newMeter, observed, usageReport } from "../src/usage.js";
import {
  readPublicStore,
  routeKey,
  workspaceSnapshot,
} from "../src/workspace.js";
import { MemoryFirestore } from "./memoryFirestore.js";
const key = Buffer.alloc(32, 8).toString("base64");
const config = {
  appId: "2385280268673513",
  configId: "1122944176782222",
  appSecret: "secret-test",
  encryptionKey: key,
  version: "v26.0",
  redirectUri:
    "https://region-project.cloudfunctions.net/instagramOAuth/callback",
  appUrl: "https://orbita.example/",
};
function setup() {
  const db = new MemoryFirestore(),
    calls = [];
  let clock = Date.parse("2026-11-04T12:00:00Z"),
    expired = false,
    hook;
  for (const tid of ["a", "b"]) {
    db.seed(`tenants/${tid}`, {
      name: tid,
      ownerUid: "owner",
      accountSlug: "conta",
      storeSlug: tid,
      currency: "BRL",
      publicSite: { enabled: true },
    });
    db.seed(`tenants/${tid}/members/owner`, {
      uid: "owner",
      active: true,
      role: "owner",
    });
    db.seed(`tenants/${tid}/members/seller`, {
      uid: "seller",
      active: true,
      role: "seller",
      permissions: [],
    });
    db.seed(`publicStoreRoutes/${routeKey(`/conta/${tid}/home`)}`, {
      tenantId: tid,
    });
  }
  const api = async (c, path, params, token) => {
    calls.push({ path, params, token });
    if (hook) await hook(path);
    if (path === "oauth/access_token")
      return { access_token: "private-suat-token" };
    if (path === "me") return { client_business_id: "100" };
    if (path === "me/assigned_instagram_accounts")
      return {
        data: [
          { id: "123", username: "conta-a" },
          { id: "456", username: "conta-b" },
        ],
      };
    if (expired) {
      const e = Error("expired");
      e.expired = true;
      throw e;
    }
    return {
      data: [
        {
          id: path.endsWith("stories") ? "33" : "22",
          media_type: "IMAGE",
          caption: "Publicação",
          media_url: "https://scontent.cdninstagram.com/image.jpg",
          permalink: "https://www.instagram.com/p/test/",
          timestamp: new Date(clock).toISOString(),
        },
      ],
    };
  };
  const create = () =>
    createInstagramService({
      db,
      config,
      api,
      now: () => clock,
      verifyUser: async (uid) => {
        if (uid !== "owner") throw Error("disabled");
      },
    });
  const s = create();
  return {
    db,
    calls,
    s,
    create,
    advance(ms) {
      clock += ms;
    },
    expire() {
      expired = true;
    },
    hook(fn) {
      hook = fn;
    },
  };
}
async function authorize(f, tid = "a") {
  const { url } = await f.s.start(tid, "owner", newMeter()),
    u = new URL(url),
    state = u.searchParams.get("state"),
    ticket = u.searchParams.get("ticket");
  const launched = await f.s.launch(state, ticket);
  await f.s.callback({ state, bind: launched.bind, code: "code" }, newMeter());
  return { state, ticket, ...launched };
}
async function connect(f, tid = "a") {
  await authorize(f, tid);
  await f.s.select(tid, "owner", "123", newMeter());
}

test("configuração exige config_id, HTTPS, versão e chave de 32 bytes", () => {
  assert.equal(unifiedConfig(config).ready, true);
  for (const patch of [
    { configId: "" },
    { redirectUri: "http://localhost/callback" },
    { encryptionKey: "bad" },
    { version: "latest" },
    { appUrl: "https://x.example/?next=evil" },
  ])
    assert.equal(unifiedConfig({ ...config, ...patch }).ready, false);
});
test("cifra autenticada não pode ser transplantada entre empresas", () => {
  const c = tokenCipher(key),
    encoded = c.seal("token", "a");
  assert.equal(c.open(encoded, "a"), "token");
  assert.throws(() => c.open(encoded, "b"));
  assert.doesNotMatch(encoded, /token/);
});
test("Unified Login usa config_id e ativos diretos, sem escopos de Páginas ou troca long-lived", async () => {
  const f = setup(),
    a = await authorize(f),
    u = new URL(a.url);
  assert.equal(u.searchParams.get("config_id"), config.configId);
  assert.equal(u.searchParams.has("scope"), false);
  assert.equal(u.searchParams.get("prompt"), "login");
  assert.deepEqual(
    f.calls.map((c) => c.path),
    ["oauth/access_token", "me", "me/assigned_instagram_accounts"],
  );
  assert.equal((await f.s.status("a", "owner")).candidates.length, 2);
});
test("estado sobrevive a outra instância, exige cookie e não admite replay", async () => {
  const f = setup(),
    u = new URL((await f.s.start("a", "owner")).url),
    state = u.searchParams.get("state"),
    ticket = u.searchParams.get("ticket");
  const launched = await f.create().launch(state, ticket);
  await assert.rejects(f.s.launch(state, ticket));
  await assert.rejects(
    f.s.callback({ state, bind: "0".repeat(64), code: "x" }),
  );
  await f.create().callback({ state, bind: launched.bind, code: "x" });
  await assert.rejects(f.s.callback({ state, bind: launched.bind, code: "x" }));
});
test("estado expirado e conta cancelada não conectam Instagram", async () => {
  const f = setup(),
    u = new URL((await f.s.start("a", "owner")).url),
    state = u.searchParams.get("state");
  const l = await f.s.launch(state, u.searchParams.get("ticket"));
  f.advance(11 * 60_000);
  await assert.rejects(f.s.callback({ state, bind: l.bind, code: "x" }));
  assert.equal((await f.s.status("a", "owner")).connected, false);
  f.advance(31_000);
  const next = new URL((await f.s.start("a", "owner")).url),
    s = next.searchParams.get("state"),
    b = await f.s.launch(s, next.searchParams.get("ticket"));
  assert.equal(
    (await f.s.callback({ state: s, bind: b.bind, error: "access_denied" }))
      .cancelled,
    true,
  );
  assert.equal((await f.s.status("a", "owner")).connected, false);
});
test("vendedor, empresa alheia e associação revogada são recusados", async () => {
  const f = setup();
  await assert.rejects(f.s.status("a", "seller"), {
    code: "permission-denied",
  });
  await assert.rejects(f.s.start("a", "outsider"), {
    code: "permission-denied",
  });
  const u = new URL((await f.s.start("a", "owner")).url),
    state = u.searchParams.get("state"),
    l = await f.s.launch(state, u.searchParams.get("ticket"));
  f.db.seed("tenants/a/members/owner", { active: false, role: "owner" });
  await assert.rejects(f.s.callback({ state, bind: l.bind, code: "x" }), {
    code: "permission-denied",
  });
  assert.equal(f.calls.length, 0);
});
test("revogação durante a troca OAuth impede persistir credenciais", async () => {
  const f = setup();
  f.hook(async (path) => {
    if (path === "me/assigned_instagram_accounts")
      f.db.seed("tenants/a/members/owner", { active: false, role: "owner" });
  });
  await assert.rejects(authorize(f), { code: "permission-denied" });
  assert.equal(
    f.db.snapshot("tenants/a/private/instagram").data().pending,
    undefined,
  );
});
test("seleção é vinculada ao usuário, conta atribuída e empresa; tokens nunca saem no status", async () => {
  const f = setup();
  await authorize(f);
  await assert.rejects(f.s.select("b", "owner", "123"));
  await assert.rejects(f.s.select("a", "owner", "999"));
  await f.s.select("a", "owner", "123");
  const status = await f.s.status("a", "owner");
  assert.equal(status.connected, true);
  assert.equal(status.publishPosts, false);
  assert.doesNotMatch(
    JSON.stringify(status),
    /private-suat|secret-test|businessId|token/,
  );
  assert.doesNotMatch(
    JSON.stringify([...f.db.docs.values()]),
    /private-suat-token/,
  );
});
test("publicação depende de opt-in, seleção e site habilitado; não vaza dados operacionais", async () => {
  const f = setup();
  await connect(f);
  assert.equal((await f.s.public("a")).posts.length, 0);
  await f.s.preferences("a", "owner", {
    publishPosts: true,
    selectedPosts: ["22"],
    publishStories: true,
    autoStories: true,
  });
  const result = await readPublicStore(f.db, "/conta/a/home", f.s, newMeter());
  assert.equal(result.instagram.posts.length, 1);
  assert.equal(result.instagram.stories.length, 1);
  assert.doesNotMatch(
    JSON.stringify(result),
    /token|ownerUid|members|private-suat/,
  );
  f.db.seed("tenants/a", {
    ...f.db.snapshot("tenants/a").data(),
    publicSite: { enabled: false },
  });
  assert.equal(
    await readPublicStore(f.db, "/conta/a/home", f.s, newMeter()),
    null,
  );
});
test("cache transacional limita consultas simultâneas e Stories expiram", async () => {
  const f = setup();
  await connect(f);
  await f.s.preferences("a", "owner", {
    publishPosts: true,
    autoPosts: true,
    publishStories: true,
    autoStories: true,
  });
  const count = f.calls.length;
  await f.s.sync("a", "owner");
  assert.equal(f.calls.length, count);
  f.advance(6 * 60_000);
  await Promise.all([f.s.sync("a", "owner"), f.s.sync("a", "owner")]);
  assert.equal(f.calls.length, count + 2);
  f.advance(25 * 60 * 60_000);
  assert.equal((await f.s.status("a", "owner")).stories.length, 0);
});
test("desconexão vence sincronização em trânsito e invalida retornos OAuth antigos", async () => {
  const f = setup();
  await connect(f);
  f.advance(6 * 60_000);
  let disconnected = false;
  f.hook(async (path) => {
    if (path.endsWith("/media") && !disconnected) {
      disconnected = true;
      await f.s.disconnect("a", "owner");
    }
  });
  await f.s.sync("a", "owner");
  assert.equal((await f.s.status("a", "owner")).connected, false);
  assert.equal((await f.s.public("a")).posts.length, 0);
  f.hook(null);
  f.advance(31_000);
  const u = new URL((await f.s.start("a", "owner")).url),
    state = u.searchParams.get("state"),
    l = await f.s.launch(state, u.searchParams.get("ticket"));
  await f.s.disconnect("a", "owner");
  await assert.rejects(f.s.callback({ state, bind: l.bind, code: "x" }));
});
test("token revogado retira ambas as seções e indica reconexão", async () => {
  const f = setup();
  await connect(f);
  f.advance(6 * 60_000);
  f.expire();
  await f.s.sync("a", "owner");
  assert.equal((await f.s.status("a", "owner")).needsReconnect, true);
  assert.equal((await f.s.public("a")).posts.length, 0);
});
test("uso por usuário/empresa e acessos públicos soma no mês, incluindo escritas de medição", async () => {
  const f = setup(),
    req = { auth: { uid: "owner", token: {} }, data: { tenantId: "a" } };
  await observed(
    f.db,
    async (req, m) => {
      await f.s.status("a", "owner", m);
      return { ok: true };
    },
    req,
  );
  const month = new Date().toISOString().slice(0, 7),
    report = await usageReport(f.db, { ...req, data: { ...req.data, month } });
  assert.equal(report.totals.functionCalls, 1);
  assert.equal(report.totals.firestoreReads, 3);
  assert.equal(report.totals.firestoreWrites, 2);
  assert.equal(report.actors[0].uid, "owner");
  const before = f.db.docs.size;
  await assert.rejects(
    observed(f.db, async (req, m) => f.s.status("b", "outsider", m), {}),
  );
  assert.equal(f.db.docs.size, before);
  await observed(
    f.db,
    async (req, m) => readPublicStore(f.db, "/conta/a/home", f.s, m),
    {},
  );
  const updated = await usageReport(f.db, {
    ...req,
    data: { ...req.data, month },
  });
  assert.equal(updated.totals.functionCalls, 2);
  assert.equal(
    updated.actors.some((a) => a.kind === "public" && a.uid === null),
    true,
  );
});
test("relatório é restrito ao dono ou plataforma; payload não escolhe usuário nem contadores", async () => {
  const f = setup();
  await assert.rejects(
    usageReport(f.db, {
      auth: { uid: "seller", token: {} },
      data: { tenantId: "a" },
    }),
    { code: "permission-denied" },
  );
  await assert.rejects(usageReport(f.db, { data: { tenantId: "a" } }), {
    code: "unauthenticated",
  });
  await assert.rejects(
    usageReport(f.db, {
      auth: { uid: "owner", token: {} },
      data: { tenantId: "a", month: "../../secret" },
    }),
    { code: "invalid-argument" },
  );
  const expectedMeter = newMeter();
  await workspaceSnapshot(
    f.db,
    { auth: { uid: "seller" }, data: { tenantId: "a" } },
    expectedMeter,
  );

  const m = newMeter();
  await workspaceSnapshot(
    f.db,
    {
      auth: { uid: "seller" },
      data: { tenantId: "a", uid: "owner", reads: 999 },
    },
    m,
  );
  assert.equal(m.uid, "seller");
  assert.equal(m.firestoreReads, expectedMeter.firestoreReads);
  assert.ok(m.firestoreReads < 999);
});

// Frontend local não altera a exigência de HTTPS no callback da Meta.
test("backend publicado permite frontend localhost sem liberar callback HTTP", () => {
  assert.equal(unifiedConfig({...config,appUrl:"http://localhost:5173/"}).ready,true);
  assert.equal(unifiedConfig({...config,appUrl:"http://127.0.0.1:5173/"}).ready,true);
  assert.equal(unifiedConfig({...config,appUrl:"http://orbita.example/"}).ready,false);
  assert.equal(unifiedConfig({...config,appUrl:"http://localhost:5173/",redirectUri:"http://localhost:5001/instagramOAuth/callback"}).ready,false);
});
