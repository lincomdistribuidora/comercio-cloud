import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createInstagramConnection,
  instagramConfig,
  projectInstagramMedia,
} from "../server/instagramConnection.js";

const config = {
  appId: "12345",
  appSecret: "secret-test-only",
  version: "v25.0",
  redirectUri: "http://localhost:5173/__orbita-instagram/callback",
};
const media = (id, timestamp) => ({
  id,
  caption: "Oferta\nDescrição",
  media_type: "IMAGE",
  media_url: "https://scontent.cdninstagram.com/photo.jpg",
  permalink: "https://www.instagram.com/p/exemplo/",
  timestamp,
});
async function fixture(fn) {
  const directory = await mkdtemp(join(tmpdir(), "orbita-instagram-"));
  try {
    await fn(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
function apiFixture(clock) {
  let revoked = false;
  const calls = [];
  return {
    calls,
    revoke() {
      revoked = true;
    },
    api: async (c, path, params, token) => {
      calls.push({ path, params, token });
      if (path === "oauth/access_token")
        return {
          access_token: params.code
            ? "short-token-private"
            : "long-token-private",
        };
      if (path === "me/accounts")
        return {
          data: [
            {
              id: "100",
              name: "Página Play",
              access_token: "page-token-private",
              instagram_business_account: {
                id: "200",
                username: "playbebidas",
              },
            },
            { id: "101", name: "Página sem Instagram" },
          ],
        };
      if (revoked) {
        const e = Error("Autorização revogada");
        e.expired = true;
        throw e;
      }
      if (path === "200/media")
        return { data: [media("301", new Date(clock() - 1000).toISOString())] };
      if (path === "200/stories")
        return {
          data: [
            media("302", new Date(clock() - 1000).toISOString()),
            media("303", new Date(clock() - 25 * 3600000).toISOString()),
          ],
        };
      throw Error("Chamada inesperada");
    },
  };
}
async function authorize(service, tenant = "loja-a", session = "session-a") {
  const start = service.start(tenant, session, "owner");
  const state = new URL(start.url).searchParams.get("state");
  await service.callback({
    state,
    bind: start.bind,
    code: "code",
    authorize: async (p) => assert.equal(p.tenantId, tenant),
  });
  await service.select(tenant, session, "100");
  return start;
}
test("configuração rejeita retorno arbitrário e não habilita sem credenciais", () => {
  assert.equal(instagramConfig().ready, false);
  assert.equal(instagramConfig(config).ready, true);
  for (const redirectUri of [
    "http://evil.example/__orbita-instagram/callback",
    "https://site.example/outro",
    "https://site.example/__orbita-instagram/callback?next=evil",
  ])
    assert.equal(instagramConfig({ ...config, redirectUri }).ready, false);
});
test("OAuth é vinculado a estado/cookie/sessão e seleção não aceita página inventada", () =>
  fixture(async (directory) => {
    let time = Date.now();
    const api = apiFixture(() => time),
      s = createInstagramConnection({
        directory,
        config,
        api: api.api,
        now: () => time,
      });
    const start = s.start("loja-a", "session-a", "owner"),
      state = new URL(start.url).searchParams.get("state");
    assert.match(start.url, /pages_show_list/);
    assert.doesNotMatch(start.url, /secret-test-only/);
    await assert.rejects(() =>
      s.callback({
        state,
        bind: "wrong",
        code: "x",
        authorize: async () => {},
      }),
    );
    await s.callback({
      state,
      bind: start.bind,
      code: "x",
      authorize: async (p) => assert.equal(p.session, "session-a"),
    });
    await assert.rejects(() =>
      s.callback({
        state,
        bind: start.bind,
        code: "x",
        authorize: async () => {},
      }),
    );
    assert.equal((await s.status("loja-a", "session-b")).candidates.length, 0);
    assert.equal((await s.status("loja-b", "session-a")).candidates.length, 0);
    await assert.rejects(() => s.select("loja-a", "session-a", "999"));
    assert.doesNotMatch(
      JSON.stringify(await s.status("loja-a", "session-a")),
      /token-private/,
    );
    s.clearSession("session-a");
    await assert.rejects(() => s.select("loja-a", "session-a", "100"));
    const exp = s.start("loja-a", "session-a", "owner");
    time += 11 * 60000;
    await assert.rejects(() =>
      s.callback({
        state: new URL(exp.url).searchParams.get("state"),
        bind: exp.bind,
        code: "x",
        authorize: async () => {},
      }),
    );
  }));
test("tokens cifrados, contas isoladas, publicação opt-in, expiração e revogação", () =>
  fixture(async (directory) => {
    let time = Date.now();
    const api = apiFixture(() => time),
      s = createInstagramConnection({
        directory,
        config,
        api: api.api,
        now: () => time,
      });
    await authorize(s);
    assert.deepEqual(await s.public("loja-a"), { posts: [], stories: [] });
    assert.equal((await s.status("loja-a", "session-a")).stories.length, 1);
    await s.preferences("loja-a", {
      publishPosts: true,
      publishStories: true,
      selectedPosts: ["301", "999"],
      selectedStories: ["302"],
    });
    const pub = await s.public("loja-a");
    assert.equal(pub.posts.length, 1);
    assert.equal(pub.stories.length, 1);
    assert.doesNotMatch(JSON.stringify(pub), /token|accountId|pageName|owner/);
    assert.deepEqual(await s.public("loja-b"), { posts: [], stories: [] });
    await authorize(s, "loja-b", "session-b");
    await s.preferences("loja-b", { publishPosts: true, autoPosts: true });
    await s.preferences("loja-a", { publishPosts: false });
    assert.equal((await s.public("loja-a")).posts.length, 0);
    assert.equal((await s.public("loja-b")).posts.length, 1);
    await s.preferences("loja-a", {
      publishPosts: true,
      publishStories: true,
      selectedPosts: ["301"],
      selectedStories: ["302"],
    });
    const encrypted = await readFile(join(directory, "instagram.enc"));
    assert.equal(encrypted.includes(Buffer.from("page-token-private")), false);
    assert.equal(encrypted.includes(Buffer.from("Oferta")), false);
    const restart = createInstagramConnection({
      directory,
      config,
      api: api.api,
      now: () => time,
    });
    assert.equal(
      (await restart.status("loja-a", "new-session")).connected,
      true,
    );
    time += 25 * 3600000;
    assert.equal((await s.public("loja-a")).stories.length, 1); // fixture supplies a newly created active Story on refresh
    api.revoke();
    await s.sync("loja-a");
    assert.deepEqual(await s.public("loja-a"), { posts: [], stories: [] });
    await s.disconnect("loja-a", "session-a");
    assert.equal((await s.status("loja-a", "session-a")).connected, false);
  }));
test("preferências filtram IDs, mídia não vaza urls arbitrárias e Stories expirados somem", () =>
  fixture(async (directory) => {
    const now = Date.now();
    assert.equal(
      projectInstagramMedia(
        media("300", new Date(now - 25 * 3600000).toISOString()),
        true,
        now,
      ),
      null,
    );
    const bad = projectInstagramMedia(
      {
        ...media("300", new Date(now).toISOString()),
        media_url: "https://evil.example/x",
        permalink: "javascript:alert(1)",
      },
      false,
      now,
    );
    assert.equal(bad, null);
    const api = apiFixture(() => now),
      s = createInstagramConnection({
        directory,
        config,
        api: api.api,
        now: () => now,
      });
    await authorize(s);
    await s.preferences("loja-a", {
      publishPosts: true,
      selectedPosts: ["999"],
    });
    assert.equal((await s.public("loja-a")).posts.length, 0);
    await s.preferences("loja-a", { publishPosts: true, autoPosts: true });
    assert.equal((await s.public("loja-a")).posts.length, 1);
  }));
test("nega callback com permissão revogada e preserva conexão anterior ao cancelar", () =>
  fixture(async (directory) => {
    const api = apiFixture(() => Date.now()),
      s = createInstagramConnection({ directory, config, api: api.api });
    await authorize(s);
    const a = s.start("loja-a", "session-a", "owner"),
      state = new URL(a.url).searchParams.get("state");
    await assert.rejects(() =>
      s.callback({
        state,
        bind: a.bind,
        code: "x",
        authorize: async () => {
          throw Error("Sem permissão");
        },
      }),
    );
    const b = s.start("loja-a", "session-a", "owner");
    await s.callback({
      state: new URL(b.url).searchParams.get("state"),
      bind: b.bind,
      error: "access_denied",
      authorize: async () => {},
    });
    assert.equal((await s.status("loja-a", "session-a")).connected, true);
  }));
