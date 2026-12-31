import { createHash } from "node:crypto";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { classifyAccountRoles } from "./domain/accountRoles.js";
import { isPlatformOperator } from "./domain/platformOperator.js";

const categories = ["platform", "products", "support", "billing", "sales"];
const audiences = ["all", "cliente", "socio", "desenvolvedor"];
const defaults = Object.freeze({ platform: true, products: true, support: true, billing: true, sales: true });

function fail(message, code = "invalid-argument") {
  throw new HttpsError(code, message);
}
function cleanString(value, max, label) {
  if (typeof value !== "string" || !value.trim() || value.length > max)
    fail("Confira o campo " + label + ".");
  return value.trim();
}
function tokenId(token) {
  return createHash("sha256").update(token).digest("hex");
}
function validToken(value) {
  return typeof value === "string" && value.length >= 100 && value.length <= 4096;
}
function cleanPreferences(value, previous = defaults) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    fail("Preferências de notificação inválidas.");
  const next = { ...defaults, ...previous };
  for (const key of categories) {
    if (Object.hasOwn(value, key)) {
      if (typeof value[key] !== "boolean") fail("Preferências de notificação inválidas.");
      next[key] = value[key];
    }
  }
  return next;
}
function onlyLocalLink(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return "/#/home";
  return value.slice(0, 300);
}
function isInvalidTokenError(code) {
  return code === "messaging/registration-token-not-registered" ||
    code === "messaging/invalid-registration-token";
}

export const notificationCenter = onCall({ region: "southamerica-east1", maxInstances: 2 }, async (req) => {
  if (!req.auth) fail("Entre na sua conta.", "unauthenticated");
  const db = getFirestore();
  const uid = req.auth.uid;
  const action = req.data?.action || "status";
  const settingsRef = db.collection("notificationPreferences").doc(uid);

  if (action === "status") {
    try {
      const [settings, devices] = await Promise.all([
        settingsRef.get(),
        db.collection("pushDevices").where("uid", "==", uid).limit(100).get(),
      ]);
      const token = req.data?.token;
      const currentDevice = validToken(token)
        ? await db.collection("pushDevices").doc(tokenId(token)).get()
        : null;
      return {
        categories: cleanPreferences(settings.get("categories") || {}, defaults),
        enabledDevices: devices.docs.filter((device) => device.get("enabled") === true).length,
        currentDeviceEnabled: currentDevice?.exists === true &&
          currentDevice.get("uid") === uid && currentDevice.get("enabled") === true,
      };
    } catch (error) {
      console.error("notificationCenter status failed", {
        code: error?.code || "unknown",
        message: error?.message || String(error),
      });
      throw error;
    }
  }

  if (action === "preferences") {
    const snapshot = await settingsRef.get();
    const next = cleanPreferences(req.data?.categories, snapshot.get("categories") || defaults);
    await settingsRef.set({ categories: next, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return { categories: next };
  }

  if (action === "register") {
    const token = req.data?.token;
    if (!validToken(token)) fail("O navegador não forneceu um token de notificação válido.");
    try {
      const id = tokenId(token);
      const ref = db.collection("pushDevices").doc(id);
      const existing = await ref.get();
      const roles = await classifyAccountRoles(db, uid, req.auth.token);
      await ref.set({
        uid,
        token,
        email: req.auth.token.email || "",
        displayName: req.auth.token.name || "",
        roles,
        enabled: true,
        updatedAt: FieldValue.serverTimestamp(),
        ...(existing.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
      }, { merge: true });
      const settings = await settingsRef.get();
      if (!settings.exists) {
        await settingsRef.set({ categories: defaults, updatedAt: FieldValue.serverTimestamp() });
      }
      return { enabled: true, roles };
    } catch (error) {
      console.error("notificationCenter register failed", {
        code: error?.code || "unknown",
        message: error?.message || String(error),
      });
      throw error;
    }
  }

  if (action === "unregister") {
    const token = req.data?.token;
    if (!validToken(token)) fail("Não foi possível identificar este dispositivo.");
    const ref = db.collection("pushDevices").doc(tokenId(token));
    const device = await ref.get();
    if (device.exists && device.get("uid") !== uid)
      fail("Este dispositivo pertence a outra conta.", "permission-denied");
    if (device.exists) await ref.delete();
    return { enabled: false };
  }

  if (action === "admin-list" || action === "admin-send") {
    if (!isPlatformOperator(req.auth.token))
      fail("Acesso exclusivo da administração da plataforma.", "permission-denied");
  }

  if (action === "admin-list") {
    const snapshot = await db.collection("pushDevices").where("enabled", "==", true).limit(5000).get();
    const grouped = new Map();
    for (const doc of snapshot.docs) {
      const row = doc.data();
      if (!row.uid) continue;
      const current = grouped.get(row.uid) || {
        uid: row.uid,
        email: row.email || "",
        displayName: row.displayName || "",
        roles: Array.isArray(row.roles) ? row.roles : ["cliente"],
        devices: 0,
        lastSeen: null,
      };
      current.devices++;
      const updated = row.updatedAt?.toMillis?.() || 0;
      if (updated > (current.lastSeen || 0)) current.lastSeen = updated;
      grouped.set(row.uid, current);
    }
    const users = [...grouped.values()].sort((a, b) =>
      (a.email || a.displayName).localeCompare(b.email || b.displayName, "pt-BR"),
    );
    return { users, devices: snapshot.size };
  }

  if (action === "admin-send") {
    const title = cleanString(req.data?.title, 80, "título");
    const body = cleanString(req.data?.body, 240, "mensagem");
    const category = req.data?.category;
    const audience = req.data?.audience;
    if (!categories.includes(category)) fail("Selecione uma categoria de alerta.");
    if (!audiences.includes(audience)) fail("Selecione um público válido.");
    const link = onlyLocalLink(req.data?.link);
    const devicesSnapshot = await db.collection("pushDevices").where("enabled", "==", true).limit(5000).get();
    const deviceRows = devicesSnapshot.docs.map((doc) => ({ ref: doc.ref, ...doc.data() }));
    const byUid = new Map();
    for (const row of deviceRows) if (row.uid) byUid.set(row.uid, true);
    const settingsByUid = new Map();
    const uids = [...byUid.keys()];
    for (let offset = 0; offset < uids.length; offset += 100) {
      const refs = uids.slice(offset, offset + 100).map((id) => db.collection("notificationPreferences").doc(id));
      const snapshots = await db.getAll(...refs);
      snapshots.forEach((snapshot) => settingsByUid.set(snapshot.id, snapshot.get("categories") || defaults));
    }
    const eligible = deviceRows.filter((row) => {
      const roles = Array.isArray(row.roles) ? row.roles : [];
      const audienceMatches = audience === "all" ||
        roles.includes(audience);
      const preferences = settingsByUid.get(row.uid) || defaults;
      return audienceMatches && preferences[category] !== false;
    });
    const results = [];
    const tokens = [];
    const refs = [];
    for (const row of eligible) {
      if (validToken(row.token)) {
        tokens.push(row.token);
        refs.push(row.ref);
      }
    }
    for (let offset = 0; offset < tokens.length; offset += 500) {
      const chunk = tokens.slice(offset, offset + 500);
      const chunkRefs = refs.slice(offset, offset + 500);
      const response = await getMessaging().sendEachForMulticast({
        tokens: chunk,
        notification: { title, body },
        data: { category, link },
        webpush: {
          notification: {
            icon: "/orbita-icon-192.png",
            badge: "/orbita-icon-192.png",
            data: { category, link },
          },
        },
      });
      results.push(response);
      const invalidRefs = [];
      response.responses.forEach((item, index) => {
        if (!item.success && isInvalidTokenError(item.error?.code))
          invalidRefs.push(chunkRefs[index].delete());
      });
      await Promise.all(invalidRefs);
    }
    const sent = results.reduce((sum, result) => sum + result.successCount, 0);
    const failed = results.reduce((sum, result) => sum + result.failureCount, 0);
    const log = db.collection("notificationBroadcasts").doc();
    await log.create({
      title, body, category, audience, link,
      requestedDevices: eligible.length,
      sent, failed,
      createdBy: uid,
      createdByEmail: req.auth.token.email || "",
      createdAt: FieldValue.serverTimestamp(),
    });
    return { recipients: eligible.length, sent, failed, users: new Set(eligible.map((item) => item.uid)).size };
  }

  fail("Ação de notificação desconhecida.", "not-found");
});
