import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { defineSecret, defineString } from "firebase-functions/params";
import { createInstagramService, id } from "./service.js";
import { observed, newMeter, saveUsage } from "../usage.js";

const appSecret = defineSecret("META_APP_SECRET"),
  encryptionKey = defineSecret("INSTAGRAM_ENCRYPTION_KEY");
const appId = defineString("META_APP_ID", { default: "" }),
  configId = defineString("META_CONFIG_ID", { default: "" });
const version = defineString("META_GRAPH_VERSION", { default: "" }),
  redirect = defineString("META_REDIRECT_URI", { default: "" });
const appUrl = defineString("ORBITA_APP_URL", { default: "" });
export const instagramOptions = {
  region: "southamerica-east1",
  secrets: [appSecret, encryptionKey],
  timeoutSeconds: 120,
  memory: "256MiB",
  minInstances: 0,
  maxInstances: 3,
};
// Criado apenas em execução: o Admin App e os segredos já estão disponíveis.
function service() {
  return createInstagramService({
    db: getFirestore(),
    config: {
      appId: appId.value(),
      configId: configId.value(),
      appSecret: appSecret.value(),
      encryptionKey: encryptionKey.value(),
      version: version.value(),
      redirectUri: redirect.value(),
      appUrl: appUrl.value(),
      emulator: process.env.FUNCTIONS_EMULATOR === "true",
    },
    verifyUser: async (uid) => {
      const u = await getAuth().getUser(uid);
      if (u.disabled)
        throw new HttpsError("permission-denied", "Conta desativada.");
    },
  });
}
function endpoint(method) {
  return onCall(instagramOptions, (req) =>
    observed(
      getFirestore(),
      async (req, meter) => {
        if (!req.auth)
          throw new HttpsError("unauthenticated", "Entre na sua conta.");
        const tid = id(req.data?.tenantId),
          uid = req.auth.uid,
          s = service();
        try {
          if (method === "select")
            return await s.select(tid, uid, id(req.data?.accountId), meter);
          if (method === "preferences")
            return await s.preferences(
              tid,
              uid,
              req.data?.preferences || {},
              meter,
            );
          return await s[method](tid, uid, meter);
        } catch (e) {
          if (e instanceof HttpsError) throw e;
          throw new HttpsError(
            "unavailable",
            "Não foi possível consultar a Meta. Confira a conexão e tente novamente.",
          );
        }
      },
      req,
    ),
  );
}
export const instagramStatus = endpoint("status");
export const instagramStart = endpoint("start");
export const instagramSelect = endpoint("select");
export const instagramSync = endpoint("sync");
export const instagramPreferences = endpoint("preferences");
export const instagramDisconnect = endpoint("disconnect");
export function publicInstagramService() {
  return service();
}
/** HTTP é necessário para o navegador da Meta; callable exige o protocolo do SDK. */
export const instagramOAuth = onRequest(instagramOptions, async (req, res) => {
  res.set({
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
  });
  if (req.method !== "GET") {
    res.status(405).send("Método não permitido.");
    return;
  }
  const state = typeof req.query.state === "string" ? req.query.state : "";
  const cookieName = /^[a-f0-9]{64}$/.test(state)
    ? `orbita_ig_${state}`
    : "orbita_ig_invalid";
  const cookieOptions = {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 10 * 60_000,
    path: "/",
  };
  const meter = newMeter(),
    started = Date.now();
  meter.functionCalls = 1;
  try {
    if (req.path === "/start") {
      const result = await service().launch(
        state,
        typeof req.query.ticket === "string" ? req.query.ticket : "",
        meter,
      );
      res.cookie(cookieName, result.bind, cookieOptions);
      res.redirect(303, result.url);
      return;
    }
    if (req.path !== "/callback") {
      res.status(404).send("Endereço não encontrado.");
      return;
    }
    const cookie =
      (req.headers.cookie || "")
        .split(";")
        .map((c) => c.trim())
        .find((c) => c.startsWith(cookieName + "="))
        ?.slice(cookieName.length + 1) || "";
    const result = await service().callback(
      { state, bind: cookie, code: req.query.code, error: req.query.error },
      meter,
    );
    res.clearCookie(cookieName, cookieOptions);
    // Não reflete query strings nem credenciais no destino ou HTML.
    res
      .status(200)
      .send(
        result.cancelled
          ? "Autorização cancelada. Volte à aba do Órbita."
          : "Autorização recebida. Volte à aba do Órbita, clique em Verificar conexão e escolha a conta desta loja.",
      );
  } catch {
    meter.failures++;
    res.clearCookie(cookieName, cookieOptions);
    res
      .status(400)
      .send(
        "Não foi possível concluir a autorização. Volte ao Órbita e inicie uma nova conexão. Confira também o portfólio e a configuração na Meta.",
      );
  } finally {
    meter.durationMs = Date.now() - started;
    try {
      await saveUsage(getFirestore(), meter);
    } catch {
      /* Não registrar parâmetros OAuth em logs. */
    }
  }
});
