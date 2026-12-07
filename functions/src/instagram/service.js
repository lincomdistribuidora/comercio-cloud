import {
  randomBytes,
  createHash,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { HttpsError } from "firebase-functions/v2/https";
import { metaRequest, projectInstagramMedia } from "./meta.js";

const lifetime = 10 * 60_000,
  cacheTime = 5 * 60_000;
const hash = (s) => createHash("sha256").update(s).digest("hex");
const random = () => randomBytes(32).toString("hex");
const numeric = (s) => /^\d{1,40}$/.test(s || "");
export function id(value) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(value))
    throw new HttpsError("invalid-argument", "Identificador inválido.");
  return value;
}
export function canManage(member) {
  return (
    member?.active === true &&
    (member.role === "owner" || member.permissions?.includes("website.manage"))
  );
}
function deny() {
  throw new HttpsError(
    "permission-denied",
    "Sem permissão para gerenciar o Instagram desta loja.",
  );
}
function invalid() {
  throw new HttpsError(
    "failed-precondition",
    "Conexão inválida ou expirada. Inicie novamente na loja.",
  );
}
/** AAD impede transplantar uma credencial cifrada entre empresas. */
export function tokenCipher(secret) {
  const key = Buffer.from(secret || "", "base64");
  if (key.length !== 32)
    throw new HttpsError(
      "failed-precondition",
      "Configure a chave de criptografia do Instagram.",
    );
  return {
    seal(token, tenantId) {
      const iv = randomBytes(12),
        c = createCipheriv("aes-256-gcm", key, iv);
      c.setAAD(Buffer.from(tenantId));
      const body = Buffer.concat([c.update(token, "utf8"), c.final()]);
      return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
    },
    open(value, tenantId) {
      const raw = Buffer.from(value, "base64"),
        c = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
      c.setAAD(Buffer.from(tenantId));
      c.setAuthTag(raw.subarray(12, 28));
      return Buffer.concat([c.update(raw.subarray(28)), c.final()]).toString(
        "utf8",
      );
    },
  };
}
export function unifiedConfig(input) {
  const c = { ...input };
  let valid = false;
  try {
    const u = new URL(c.redirectUri),
      app = new URL(c.appUrl);
    valid =
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      u.pathname.endsWith("/instagramOAuth/callback") &&
      !app.username &&
      !app.password &&
      !app.search &&
      !app.hash &&
      app.pathname === "/" &&
      (app.protocol === "https:" ||
        (app.protocol === "http:" &&
          ["localhost", "127.0.0.1"].includes(app.hostname)));
  } catch { /* Invalid URLs leave the integration marked as unavailable. */ }
  c.ready = !!(
    numeric(c.appId) &&
    numeric(c.configId) &&
    c.appSecret &&
    /^v\d+\.\d+$/.test(c.version) &&
    valid &&
    Buffer.from(c.encryptionKey || "", "base64").length === 32
  );
  return c;
}
export function connectionSummary(r, now = Date.now()) {
  const c = r.connection;
  return c
    ? {
        connected: true,
        needsReconnect: c.authorized !== true,
        username: c.username,
        pageName: "",
        syncedAt: c.syncedAt || "",
        error: c.error || "",
        ...Object.fromEntries(
          ["publishPosts", "publishStories", "autoPosts", "autoStories"].map(
            (k) => [k, !!c[k]],
          ),
        ),
        selectedPosts: c.selectedPosts || [],
        selectedStories: c.selectedStories || [],
        posts: c.posts || [],
        stories: (c.stories || []).filter((s) => Date.parse(s.expiresAt) > now),
      }
    : { connected: false };
}
export function publicInstagram(r, now = Date.now()) {
  const c = r.connection;
  if (
    !c?.authorized ||
    !c.syncedAt ||
    now - Date.parse(c.syncedAt) > 60 * 60_000
  )
    return { posts: [], stories: [] };
  return {
    username: c.username,
    posts: c.publishPosts
      ? (c.posts || [])
          .filter((p) => c.autoPosts || c.selectedPosts?.includes(p.id))
          .slice(0, 20)
      : [],
    stories: c.publishStories
      ? (c.stories || [])
          .filter(
            (p) =>
              Date.parse(p.expiresAt) > now &&
              (c.autoStories || c.selectedStories?.includes(p.id)),
          )
          .slice(0, 12)
      : [],
  };
}
/** Nenhuma credencial ou pendência depende da memória ou do disco de uma instância. */
export function createInstagramService({
  db,
  config,
  verifyUser,
  api = metaRequest,
  now = () => Date.now(),
}) {
  const c = unifiedConfig(config);
  const ref = (tid) => db.doc(`tenants/${id(tid)}/private/instagram`);
  const stateRef = (state) => db.doc(`instagramOAuthStates/${hash(state)}`);
  const needConfig = () => {
    if (!c.ready)
      throw new HttpsError(
        "failed-precondition",
        "Configure o aplicativo Meta e os segredos nas Functions.",
      );
  };
  const cipher = () => tokenCipher(c.encryptionKey);
  async function access(tid, uid, meter) {
    const [t, m] = await Promise.all([
      db.doc(`tenants/${id(tid)}`).get(),
      db.doc(`tenants/${id(tid)}/members/${id(uid)}`).get(),
    ]);
    if (meter) meter.firestoreReads += 2;
    if (!t.exists || t.data().archived || !canManage(m.data())) deny();
    if (meter) {
      meter.authorized = true;
      meter.tenantId = tid;
      meter.uid = uid;
    }
  }
  /** Validação de acesso e versão dentro da mesma transação da alteração. */
  async function mutate(tid, uid, change, meter) {
    return db.runTransaction(async (tx) => {
      const [r, t, m] = await Promise.all([
        tx.get(ref(tid)),
        tx.get(db.doc(`tenants/${id(tid)}`)),
        uid ? tx.get(db.doc(`tenants/${id(tid)}/members/${id(uid)}`)) : null,
      ]);
      if (meter) meter.firestoreReads += uid ? 3 : 2;
      if (
        !t.exists ||
        t.data().archived ||
        (uid ? !canManage(m?.data()) : t.data().publicSite?.enabled !== true)
      )
        deny();
      if (meter) {
        meter.authorized = true;
        meter.tenantId = tid;
        meter.uid = uid;
      }
      const data = r.data() || {};
      const result = change(data);
      tx.set(ref(tid), data);
      if (meter) meter.firestoreWrites++;
      return result;
    });
  }
  async function read(tid, meter) {
    if (meter) meter.firestoreReads++;
    return (await ref(tid).get()).data() || {};
  }
  async function graph(path, params, token, meter, post = false) {
    if (meter) meter.metaCalls++;
    return api(c, path, params, token, post);
  }
  return {
    async status(tid, uid, meter) {
      await access(tid, uid, meter);
      const r = await read(tid, meter),
        p = r.pending;
      return {
        configured: c.ready,
        redirectUri: c.redirectUri || "",
        ...connectionSummary(r, now()),
        candidates:
          p?.uid === uid && p.until > now()
            ? p.accounts.map(({ id, username }) => ({
                id,
                username,
                name: username,
              }))
            : [],
        notice:
          p?.uid === uid && p.until > now()
            ? p.accounts.length
              ? "Escolha a conta autorizada para esta loja."
              : "A Meta não retornou contas profissionais atribuídas. Confira o portfólio e os ativos compartilhados."
            : "",
      };
    },
    async start(tid, uid, meter) {
      needConfig();
      await access(tid, uid, meter);
      const state = random(),
        ticket = random();
      await db.runTransaction(async (tx) => {
        const [r, t, m] = await Promise.all([
          tx.get(ref(tid)),
          tx.get(db.doc(`tenants/${tid}`)),
          tx.get(db.doc(`tenants/${tid}/members/${uid}`)),
        ]);
        if (meter) meter.firestoreReads += 3;
        if (!t.exists || t.data().archived || !canManage(m.data())) deny();
        if (meter) {
          meter.authorized = true;
          meter.tenantId = tid;
          meter.uid = uid;
        }
        const data = r.data() || {};
        if (data.startedAt && now() - data.startedAt < 30_000)
          throw new HttpsError(
            "resource-exhausted",
            "Aguarde 30 segundos antes de iniciar outra conexão.",
          );
        data.generation = random();
        data.startedAt = now();
        delete data.pending;
        tx.set(ref(tid), data);
        tx.create(stateRef(state), {
          tid,
          uid,
          generation: data.generation,
          ticketHash: hash(ticket),
          until: now() + lifetime,
          expireAt: new Date(now() + lifetime),
        });
        if (meter) meter.firestoreWrites += 2;
      });
      const u = new URL(c.redirectUri.replace(/\/callback$/, "/start"));
      u.search = new URLSearchParams({ state, ticket }).toString();
      return { url: u.href };
    },
    async launch(state, ticket, meter) {
      needConfig();
      if (
        !/^[a-f0-9]{64}$/.test(state || "") ||
        !/^[a-f0-9]{64}$/.test(ticket || "")
      )
        invalid();
      const bind = random();
      await db.runTransaction(async (tx) => {
        const s = await tx.get(stateRef(state)),
          p = s.data();
        if (
          !p ||
          p.until <= now() ||
          p.ticketHash !== hash(ticket) ||
          p.bindHash
        )
          invalid();
        const [t, m] = await Promise.all([
          tx.get(db.doc(`tenants/${p.tid}`)),
          tx.get(db.doc(`tenants/${p.tid}/members/${p.uid}`)),
        ]);
        if (!t.exists || t.data().archived || !canManage(m.data())) deny();
        if (meter) {
          meter.authorized = true;
          meter.tenantId = p.tid;
          meter.uid = p.uid;
          meter.firestoreReads += 3;
          meter.firestoreWrites++;
        }
        tx.update(s.ref, { bindHash: hash(bind), ticketHash: "" });
      });
      const u = new URL(`https://www.facebook.com/${c.version}/dialog/oauth`);
      u.search = new URLSearchParams({
        client_id: c.appId,
        config_id: c.configId,
        redirect_uri: c.redirectUri,
        response_type: "code",
        override_default_response_type: "true",
        prompt: "login",
        state,
      }).toString();
      return { url: u.href, bind };
    },
    async callback({ state, bind, code, error }, meter) {
      needConfig();
      if (
        !/^[a-f0-9]{64}$/.test(state || "") ||
        !/^[a-f0-9]{64}$/.test(bind || "")
      )
        invalid();
      // O estado só é consumido por um navegador com o cookie correto.
      const p = await db.runTransaction(async (tx) => {
        const s = await tx.get(stateRef(state)),
          pending = s.data();
        if (
          !pending ||
          pending.until <= now() ||
          pending.bindHash !== hash(bind)
        )
          invalid();
        tx.delete(s.ref);
        return pending;
      });
      if (meter) {
        meter.tenantId = p.tid;
        meter.uid = p.uid;
        meter.firestoreReads++;
        meter.firestoreWrites++;
      }
      await verifyUser(p.uid);
      await access(p.tid, p.uid, meter);
      if (error) return { cancelled: true };
      if (typeof code !== "string" || !code || code.length > 4096) invalid();
      const token = await graph(
        "oauth/access_token",
        {
          client_id: c.appId,
          client_secret: c.appSecret,
          redirect_uri: c.redirectUri,
          code,
        },
        "",
        meter,
        true,
      );
      if (
        typeof token.access_token !== "string" ||
        token.access_token.length > 8192
      )
        throw new HttpsError(
          "failed-precondition",
          "A Meta não retornou autorização.",
        );
      // SUAT do Unified Login: não trocar por fb_exchange_token nem consultar Páginas.
      const business = await graph(
        "me",
        { fields: "client_business_id" },
        token.access_token,
        meter,
      );
      let accounts = [],
        after = "";
      for (let page = 0; page < 4; page++) {
        const result = await graph(
          "me/assigned_instagram_accounts",
          { fields: "id,username", limit: "25", ...(after ? { after } : {}) },
          token.access_token,
          meter,
        );
        accounts.push(
          ...(result.data || [])
            .filter((a) => numeric(a.id))
            .map((a) => ({
              id: a.id,
              username: String(a.username || "").slice(0, 100),
            })),
        );
        after = result.paging?.cursors?.after;
        if (!result.paging?.next || !after || after.length > 1024) break;
      }
      accounts = [...new Map(accounts.map((a) => [a.id, a])).values()];
      await verifyUser(p.uid);
      await mutate(
        p.tid,
        p.uid,
        (r) => {
          if (r.generation !== p.generation) invalid();
          r.pending = {
            uid: p.uid,
            until: now() + lifetime,
            accounts,
            token: cipher().seal(token.access_token, p.tid),
            businessId: String(business.client_business_id || "").slice(0, 100),
          };
        },
        meter,
      );
      return { cancelled: false };
    },
    async select(tid, uid, accountId, meter) {
      needConfig();
      await mutate(
        tid,
        uid,
        (r) => {
          const p = r.pending,
            a = p?.accounts.find((a) => a.id === accountId);
          if (!p || p.uid !== uid || p.until <= now() || !a) invalid();
          r.generation = random();
          r.connection = {
            accountId: a.id,
            username: a.username,
            token: p.token,
            businessId: p.businessId,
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
          delete r.pending;
          delete r.lease;
          delete r.attemptedAt;
        },
        meter,
      );
      return this.sync(tid, uid, meter);
    },
    async sync(tid, uid, meter) {
      needConfig();
      const lease = random();
      const captured = await mutate(
        tid,
        uid,
        (r) => {
          if (!r.connection?.authorized)
            throw new HttpsError(
              "failed-precondition",
              "Conecte o Instagram novamente.",
            );
          if (
            !uid &&
            !r.connection.publishPosts &&
            !r.connection.publishStories
          )
            return null;
          if (
            (r.lease?.until || 0) > now() ||
            now() - (r.attemptedAt || 0) < cacheTime
          )
            return null;
          r.lease = { id: lease, until: now() + 60_000 };
          r.attemptedAt = now();
          return structuredClone({
            connection: r.connection,
            generation: r.generation,
          });
        },
        meter,
      );
      if (!captured) return { cached: true };
      const record = captured.connection,
        token = cipher().open(record.token, tid),
        fields =
          "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp";
      const results = await Promise.allSettled(
        ["media", "stories"].map((edge) =>
          graph(
            `${record.accountId}/${edge}`,
            { fields, limit: "25" },
            token,
            meter,
          ),
        ),
      );
      const expired = results.some(
        (r) => r.status === "rejected" && r.reason.expired,
      );
      await mutate(
        tid,
        uid,
        (r) => {
          // Desconexão/reconexão concorrente vence a consulta em trânsito.
          if (r.generation !== captured.generation || r.lease?.id !== lease)
            return;
          for (let i = 0; i < 2; i++)
            r.connection[i ? "stories" : "posts"] =
              !expired && results[i].status === "fulfilled"
                ? (results[i].value.data || [])
                    .map((p) => projectInstagramMedia(p, !!i, now()))
                    .filter(Boolean)
                    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
                : [];
          r.connection.authorized = !expired;
          r.connection.error = expired
            ? "Autorização revogada ou expirada. Conecte novamente."
            : results.some((r) => r.status === "rejected")
              ? "Parte do conteúdo não foi liberada pela Meta. Confira as permissões."
              : "";
          r.connection.syncedAt = new Date(now()).toISOString();
          delete r.lease;
        },
        meter,
      );
      return { cached: false };
    },
    async preferences(tid, uid, input, meter) {
      await mutate(
        tid,
        uid,
        (r) => {
          const v = r.connection;
          if (!v?.authorized) invalid();
          for (const k of [
            "publishPosts",
            "publishStories",
            "autoPosts",
            "autoStories",
          ])
            v[k] = input[k] === true;
          for (const [k, edge] of [
            ["selectedPosts", "posts"],
            ["selectedStories", "stories"],
          ])
            v[k] = [...new Set(Array.isArray(input[k]) ? input[k] : [])]
              .filter((id) => v[edge]?.some((p) => p.id === id))
              .slice(0, 25);
        },
        meter,
      );
      return { ok: true };
    },
    async disconnect(tid, uid, meter) {
      await mutate(
        tid,
        uid,
        (r) => {
          r.generation = random();
          delete r.connection;
          delete r.pending;
          delete r.lease;
        },
        meter,
      );
      return { ok: true };
    },
    async public(tid, meter) {
      let r = await read(tid, meter);
      if (
        r.connection?.authorized &&
        (r.connection.publishPosts || r.connection.publishStories) &&
        now() - (r.attemptedAt || 0) >= cacheTime
      ) {
        try {
          await this.sync(tid, null, meter);
          r = await read(tid, meter);
        } catch {
          return { posts: [], stories: [] };
        }
      }
      return publicInstagram(r, now());
    },
  };
}
