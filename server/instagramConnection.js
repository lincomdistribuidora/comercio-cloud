import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { resolve } from "node:path";
import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  createHmac,
} from "node:crypto";

const ttl = 10 * 60 * 1000,
  cacheTime = 5 * 60 * 1000;
const numeric = (v) => /^\d{1,40}$/.test(String(v || ""));
const text = (v, n = 600) => String(v || "").slice(0, n);
function httpsUrl(v, hosts) {
  try {
    const u = new URL(v);
    return u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.port &&
      hosts.some((h) => u.hostname === h || u.hostname.endsWith("." + h))
      ? u.href
      : "";
  } catch {
    return "";
  }
}
export function instagramConfig(input = {}) {
  const c = {
    appId: input.appId || "",
    appSecret: input.appSecret || "",
    version: input.version || "",
    redirectUri: input.redirectUri || "",
  };
  let validRedirect = false;
  try {
    const u = new URL(c.redirectUri);
    validRedirect =
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      u.pathname === "/__orbita-instagram/callback" &&
      (u.protocol === "https:" ||
        (u.protocol === "http:" &&
          ["localhost", "127.0.0.1"].includes(u.hostname)));
  } catch {}
  return {
    ...c,
    ready:
      numeric(c.appId) &&
      !!c.appSecret &&
      /^v\d+\.\d+$/.test(c.version) &&
      validRedirect,
  };
}
/** Cofre separado da base comercial e dos backups. Nunca retorna tokens ao cliente. */
export function encryptedVault(directory) {
  const file = resolve(directory, "instagram.enc"),
    keyFile = resolve(directory, "instagram.key");
  let key;
  async function getKey() {
    if (key) return key;
    await mkdir(directory, { recursive: true, mode: 0o700 });
    try {
      key = await readFile(keyFile);
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
      key = randomBytes(32);
      await writeFile(keyFile, key, { mode: 0o600, flag: "wx" });
    }
    if (key.length !== 32) throw Error("Chave de integração inválida.");
    return key;
  }
  return {
    async read() {
      let raw;
      try {
        raw = await readFile(file);
      } catch (e) {
        if (e.code === "ENOENT") return {};
        throw e;
      }
      const decipher = createDecipheriv(
        "aes-256-gcm",
        await getKey(),
        raw.subarray(0, 12),
      );
      decipher.setAuthTag(raw.subarray(12, 28));
      return JSON.parse(
        Buffer.concat([
          decipher.update(raw.subarray(28)),
          decipher.final(),
        ]).toString(),
      );
    },
    async write(data) {
      const iv = randomBytes(12),
        cipher = createCipheriv("aes-256-gcm", await getKey(), iv),
        encrypted = Buffer.concat([
          cipher.update(JSON.stringify(data), "utf8"),
          cipher.final(),
        ]);
      await writeFile(
        file + ".tmp",
        Buffer.concat([iv, cipher.getAuthTag(), encrypted]),
        { mode: 0o600 },
      );
      await rename(file + ".tmp", file);
    },
  };
}
export async function metaRequest(
  config,
  path,
  params = {},
  token = "",
  post = false,
) {
  const u = new URL(`https://graph.facebook.com/${config.version}/${path}`),
    values = { ...params };
  if (token) {
    values.access_token = token;
    values.appsecret_proof = createHmac("sha256", config.appSecret)
      .update(token)
      .digest("hex");
  }
  const options = {
    method: post ? "POST" : "GET",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  };
  if (post) {
    options.headers = { "Content-Type": "application/x-www-form-urlencoded" };
    options.body = new URLSearchParams(values);
  } else u.search = new URLSearchParams(values).toString();
  let response;
  try {
    response = await fetch(u, options);
  } catch {
    throw Error("Meta indisponível. Tente novamente.");
  }
  let size = 0,
    chunks = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 2 * 1024 * 1024)
      throw Error("Resposta da Meta acima do limite.");
    chunks.push(Buffer.from(chunk));
  }
  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    throw Error("Resposta inválida da Meta.");
  }
  if (!response.ok || data.error) {
    const e = Error(
      data.error?.code === 190
        ? "Autorização expirada ou revogada. Conecte novamente."
        : "A Meta não liberou esta consulta. Confira as permissões e a configuração do aplicativo.",
    );
    e.expired = data.error?.code === 190;
    throw e;
  }
  return data;
}
export function projectInstagramMedia(raw, story = false, now = Date.now()) {
  if (
    !numeric(raw.id) ||
    !["IMAGE", "VIDEO", "CAROUSEL_ALBUM"].includes(raw.media_type)
  )
    return null;
  const time = Date.parse(raw.timestamp),
    expires = time + 24 * 60 * 60 * 1000;
  if (!Number.isFinite(time) || time > now + 60000 || (story && expires <= now))
    return null;
  const image = httpsUrl(
    raw.media_type === "VIDEO" ? raw.thumbnail_url : raw.media_url,
    ["cdninstagram.com", "fbcdn.net"],
  );
  const video =
    raw.media_type === "VIDEO"
      ? httpsUrl(raw.media_url, ["cdninstagram.com", "fbcdn.net"])
      : "";
  const url = httpsUrl(raw.permalink, ["instagram.com"]);
  if (!image && !video && !url) return null;
  return {
    id: String(raw.id),
    type: raw.media_type,
    title: text(
      raw.caption?.split("\n")[0] ||
        (story ? "Story da loja" : "Publicação no Instagram"),
      120,
    ),
    description: text(raw.caption),
    image,
    video,
    url,
    timestamp: new Date(time).toISOString(),
    ...(story ? { expiresAt: new Date(expires).toISOString() } : {}),
  };
}
/** Facebook Login é usado para suportar a leitura de posts E Stories. */
export function createInstagramConnection({
  directory,
  config = {},
  api = metaRequest,
  now = () => Date.now(),
}) {
  const c = instagramConfig(config),
    vault = encryptedVault(directory),
    states = new Map(),
    choices = new Map(),
    messages = new Map();
  const key = (session, tenant) => session + ":" + tenant;
  function requireConfig() {
    if (!c.ready)
      throw Error("Configure o aplicativo Meta no servidor antes de conectar.");
  }
  function prune() {
    for (const map of [states, choices, messages])
      for (const [k, v] of map) if (v.until < now()) map.delete(k);
  }
  function summary(record) {
    return record
      ? {
          connected: true,
          needsReconnect: record.authorized !== true,
          username: record.username,
          pageName: record.pageName,
          syncedAt: record.syncedAt || "",
          error: record.error || "",
          publishPosts: !!record.publishPosts,
          publishStories: !!record.publishStories,
          autoPosts: !!record.autoPosts,
          autoStories: !!record.autoStories,
          selectedPosts: record.selectedPosts || [],
          selectedStories: record.selectedStories || [],
          posts: record.posts || [],
          stories: (record.stories || []).filter(
            (s) => Date.parse(s.expiresAt) > now(),
          ),
        }
      : { connected: false };
  }
  async function syncRecord(record) {
    const fields =
      "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp";
    const responses = await Promise.allSettled(
      ["media", "stories"].map((edge) =>
        api(
          c,
          `${record.accountId}/${edge}`,
          { fields, limit: "25" },
          record.token,
        ),
      ),
    );
    if (responses.some((r) => r.status === "rejected" && r.reason.expired)) {
      record.error = "Autorização expirada ou revogada. Conecte novamente.";
      record.posts = [];
      record.stories = [];
      record.authorized = false;
      return;
    }
    for (let i = 0; i < 2; i++) {
      const edge = i ? "stories" : "posts",
        r = responses[i];
      record[edge] =
        r.status === "fulfilled"
          ? (r.value.data || [])
              .map((item) => projectInstagramMedia(item, !!i, now()))
              .filter(Boolean)
              .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
          : [];
    }
    record.error = responses.some((r) => r.status === "rejected")
      ? "Parte do conteúdo não foi liberada pela Meta. Confira as permissões antes de tentar novamente."
      : "";
    record.syncedAt = new Date(now()).toISOString();
  }
  return {
    clearSession(session) {
      for (const [k, v] of states) if (v.session === session) states.delete(k);
      for (const map of [choices, messages])
        for (const k of map.keys())
          if (k.startsWith(session + ":")) map.delete(k);
    },
    async status(tenantId, session) {
      prune();
      const records = await vault.read(),
        pending = choices.get(key(session, tenantId));
      return {
        configured: c.ready,
        redirectUri: c.redirectUri || "",
        ...summary(records[tenantId]),
        candidates:
          pending?.pages.map(({ id, name, username }) => ({
            id,
            name,
            username,
          })) || [],
        notice: messages.get(key(session, tenantId))?.message || "",
      };
    },
    start(tenantId, session, userId) {
      requireConfig();
      prune();
      if (states.size >= 200)
        throw Error("Muitas conexões pendentes. Tente mais tarde.");
      for (const [s, v] of states)
        if (v.session === session && v.tenantId === tenantId) states.delete(s);
      choices.delete(key(session, tenantId));
      messages.delete(key(session, tenantId));
      const state = randomBytes(32).toString("hex"),
        bind = randomBytes(32).toString("hex");
      states.set(state, {
        tenantId,
        session,
        userId,
        bind,
        until: now() + ttl,
      });
      const u = new URL(`https://www.facebook.com/${c.version}/dialog/oauth`);
      u.search = new URLSearchParams({
        client_id: c.appId,
        redirect_uri: c.redirectUri,
        response_type: "code",
        scope: "pages_show_list,pages_read_engagement,instagram_basic",
        state,
        auth_type: "rerequest",
      }).toString();
      return { url: u.href, bind, secure: c.redirectUri.startsWith("https:") };
    },
    async callback({ state, bind, code, error, authorize }) {
      prune();
      const pending = states.get(state);
      if (!pending || pending.bind !== bind)
        throw Error("Conexão inválida ou expirada. Inicie novamente na loja.");
      states.delete(state);
      await authorize(pending);
      const k = key(pending.session, pending.tenantId);
      if (error) {
        messages.set(k, {
          message:
            "Autorização cancelada na Meta. Nenhuma conexão foi alterada.",
          until: now() + ttl,
        });
        return;
      }
      if (!code || code.length > 4096)
        throw Error("Código de autorização inválido.");
      requireConfig();
      try {
        const short = await api(
          c,
          "oauth/access_token",
          {
            client_id: c.appId,
            client_secret: c.appSecret,
            redirect_uri: c.redirectUri,
            code,
          },
          "",
          true,
        );
        const long = await api(
          c,
          "oauth/access_token",
          {
            grant_type: "fb_exchange_token",
            client_id: c.appId,
            client_secret: c.appSecret,
            fb_exchange_token: short.access_token,
          },
          "",
          true,
        );
        if (!long.access_token) throw Error("A Meta não retornou autorização.");
        let after = "",
          pages = [];
        for (let i = 0; i < 4; i++) {
          const response = await api(
            c,
            "me/accounts",
            {
              fields:
                "id,name,access_token,instagram_business_account{id,username}",
              limit: "25",
              ...(after ? { after } : {}),
            },
            long.access_token,
          );
          pages.push(
            ...(response.data || [])
              .filter(
                (p) =>
                  numeric(p.id) &&
                  numeric(p.instagram_business_account?.id) &&
                  p.access_token,
              )
              .map((p) => ({
                id: p.id,
                name: text(p.name, 120),
                username: text(p.instagram_business_account.username, 100),
                accountId: p.instagram_business_account.id,
                token: p.access_token,
              })),
          );
          after = response.paging?.cursors?.after;
          if (!response.paging?.next || !after || after.length > 1024) break;
        }
        // Revogação de permissão/logout durante o OAuth invalida também o resultado.
        await authorize(pending);
        choices.set(k, {
          tenantId: pending.tenantId,
          pages,
          until: now() + ttl,
        });
        messages.set(k, {
          message: pages.length
            ? "Escolha a conta autorizada para esta loja."
            : "Nenhuma Página com Instagram profissional vinculado foi retornada. Confira a vinculação e as permissões.",
          until: now() + ttl,
        });
      } catch (e) {
        messages.set(k, { message: e.message, until: now() + ttl });
        throw e;
      }
    },
    async select(tenantId, session, pageId) {
      prune();
      const pending = choices.get(key(session, tenantId)),
        p = pending?.pages.find((p) => p.id === pageId);
      if (!p) throw Error("Seleção expirada. Conecte novamente.");
      const records = await vault.read();
      records[tenantId] = {
        token: p.token,
        accountId: p.accountId,
        username: p.username,
        pageName: p.name,
        authorized: true,
        publishPosts: false,
        publishStories: false,
        autoPosts: false,
        autoStories: false,
        selectedPosts: [],
        selectedStories: [],
        posts: [],
        stories: [],
      };
      await syncRecord(records[tenantId]);
      await vault.write(records);
      choices.delete(key(session, tenantId));
      messages.delete(key(session, tenantId));
      return true;
    },
    async sync(tenantId) {
      requireConfig();
      const records = await vault.read(),
        r = records[tenantId];
      if (!r?.authorized)
        throw Error("Conecte a conta novamente para atualizar.");
      await syncRecord(r);
      await vault.write(records);
      return true;
    },
    async preferences(tenantId, input) {
      const records = await vault.read(),
        r = records[tenantId];
      if (!r?.authorized) throw Error("Conecte a conta novamente.");
      for (const field of [
        "publishPosts",
        "publishStories",
        "autoPosts",
        "autoStories",
      ])
        r[field] = input[field] === true;
      for (const [field, edge] of [
        ["selectedPosts", "posts"],
        ["selectedStories", "stories"],
      ])
        r[field] = [...new Set(Array.isArray(input[field]) ? input[field] : [])]
          .filter((id) => r[edge]?.some((p) => p.id === id))
          .slice(0, 25);
      await vault.write(records);
      return true;
    },
    async disconnect(tenantId, session) {
      const records = await vault.read();
      delete records[tenantId];
      await vault.write(records);
      choices.delete(key(session, tenantId));
      messages.delete(key(session, tenantId));
      for (const [k, v] of states)
        if (v.tenantId === tenantId) states.delete(k);
      for (const [k, v] of choices)
        if (v.tenantId === tenantId) choices.delete(k);
      return true;
    },
    async public(tenantId) {
      const records = await vault.read(),
        r = records[tenantId];
      if (!c.ready || !r?.authorized || (!r.publishPosts && !r.publishStories))
        return { posts: [], stories: [] };
      if (c.ready && now() - Date.parse(r.syncedAt || 0) >= cacheTime) {
        try {
          await syncRecord(r);
        } catch {
          r.error = "Atualização temporariamente indisponível.";
        }
        await vault.write(records);
      }
      if (
        !r.authorized ||
        !r.syncedAt ||
        now() - Date.parse(r.syncedAt) > 60 * 60 * 1000
      )
        return { posts: [], stories: [] };
      return {
        username: r.username,
        posts: r.publishPosts
          ? (r.posts || [])
              .filter((p) => r.autoPosts || r.selectedPosts.includes(p.id))
              .slice(0, 12)
          : [],
        stories: r.publishStories
          ? (r.stories || [])
              .filter(
                (p) =>
                  Date.parse(p.expiresAt) > now() &&
                  (r.autoStories || r.selectedStories.includes(p.id)),
              )
              .slice(0, 12)
          : [],
      };
    },
  };
}
