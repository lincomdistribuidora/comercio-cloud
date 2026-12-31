import { collaborationProfiles } from "./domain/collaborationProfiles.js";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { isPlatformOperator } from "./domain/platformOperator.js";

const DEFAULT_SELLER = Object.freeze({
  enabled: false,
  displayName: "",
  bio: "",
  whatsappEnabled: false,
  inAppEnabled: true,
  pushEnabled: false,
});
const DEFAULT_TERMS = Object.freeze({
  model: "orbita_standard",
  majoritaryRole: "developer",
  developerPercent: 50,
  sellerPercent: 0,
  bonusReservePercent: 20,
  operationPercent: 30,
  customerPaysUsageCosts: false,
});

function fail(message, code = "invalid-argument") {
  throw new HttpsError(code, message);
}
function cleanText(value, max, required = false) {
  if (typeof value !== "string" || value.length > max || (required && !value.trim())) {
    fail("Confira as informações do formulário.");
  }
  return value.trim();
}
function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
}
function validPhone(value) {
  return /^\+?[0-9]{10,15}$/.test(value);
}
function validUid(value) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
}
function isInvalidTokenError(code) {
  return code === "messaging/registration-token-not-registered" ||
    code === "messaging/invalid-registration-token";
}
function publicSeller(uid, partner) {
  const profile = { ...DEFAULT_SELLER, ...(partner.sellerProfile || {}) };
  const contact = partner.contact || {};
  const phone = validPhone(String(contact.phone || "")) ? contact.phone : "";
  return {
    uid,
    name: profile.displayName || contact.name || "Representante Órbita",
    bio: profile.bio || "",
    whatsappEnabled: profile.whatsappEnabled === true && !!phone,
    phone: profile.whatsappEnabled === true && phone ? phone : "",
    inAppEnabled: profile.inAppEnabled === true,
  };
}
async function notifySeller(db, uid, title, body, conversationId, destination = "/#/parceiros/portal") {
  const [prefs, devices] = await Promise.all([
    db.doc("notificationPreferences/" + uid).get(),
    db.collection("pushDevices").where("uid", "==", uid).where("enabled", "==", true).limit(100).get(),
  ]);
  if (prefs.get("categories.sales") === false) return 0;
  const rows = devices.docs.filter(doc => typeof doc.get("token") === "string" && doc.get("token").length >= 100);
  if (!rows.length) return 0;
  let sent = 0;
  for (let offset = 0; offset < rows.length; offset += 500) {
    const chunk = rows.slice(offset, offset + 500);
    const result = await getMessaging().sendEachForMulticast({
      tokens: chunk.map(doc => doc.get("token")),
      notification: { title, body },
      data: { category: "sales", link: destination + (conversationId ? "?conversation=" + conversationId : "") },
      webpush: {
        notification: {
          icon: "/orbita-icon-192.png",
          badge: "/orbita-icon-192.png",
          data: { category: "sales", link: destination + (conversationId ? "?conversation=" + conversationId : "") },
        },
      },
    });
    sent += result.successCount;
    const invalid = [];
    result.responses.forEach((response, index) => {
      if (!response.success && isInvalidTokenError(response.error?.code)) invalid.push(chunk[index].ref.delete());
    });
    if (invalid.length) await Promise.all(invalid);
  }
  return sent;
}

export const partnerMarketplace = onCall(
  { region: "southamerica-east1", maxInstances: 2 },
  async req => {
    const db = getFirestore();
    const action = req.data?.action || "directory";

    if (action === "directory") {
      const snapshot = await db.collection("partners")
        .where("sellerProfile.enabled", "==", true)
        .limit(100)
        .get();
      return {
        sellers: snapshot.docs
          .filter(doc => collaborationProfiles(doc.get("profiles")).commercial && !["inactive_unpaid", "canceled_by_customer"].includes(doc.get("status")))
          .map(doc => publicSeller(doc.id, doc.data()))
          .filter(seller => seller.whatsappEnabled || seller.inAppEnabled)
          .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
      };
    }

    if (!req.auth) fail("Entre na sua conta.", "unauthenticated");
    const uid = req.auth.uid;
    const partnerRef = db.collection("partners").doc(uid);

    if (action === "profile") {
      const partner = await partnerRef.get();
      if (!partner.exists) fail("Cadastre-se como sócio primeiro.", "failed-precondition");
      return {
        seller: { ...DEFAULT_SELLER, ...(partner.get("sellerProfile") || {}) },
        terms: { ...DEFAULT_TERMS, ...(partner.get("commercialTerms") || {}) },
      };
    }

    if (action === "configure-seller") {
      const partner = await partnerRef.get();
      if (!partner.exists || !collaborationProfiles(partner.get("profiles")).commercial) fail("Ative o perfil comercial.", "permission-denied");
      const submitted = req.data?.seller || {};
      const contact = partner.get("contact") || {};
      const seller = {
        enabled: submitted.enabled === true,
        displayName: cleanText(submitted.displayName || contact.name || "", 80),
        bio: cleanText(submitted.bio || "", 500),
        whatsappEnabled: submitted.whatsappEnabled === true,
        inAppEnabled: submitted.inAppEnabled === true,
        pushEnabled: submitted.pushEnabled === true,
      };
      if (seller.enabled && !seller.whatsappEnabled && !seller.inAppEnabled) {
        fail("Ative ao menos um canal de contato antes de publicar seu perfil.");
      }
      if (seller.whatsappEnabled && !validPhone(String(contact.phone || ""))) {
        fail("Cadastre um telefone válido na página Link e contato antes de ativar o WhatsApp.");
      }
      await partnerRef.update({ sellerProfile: { ...seller, updatedAt: FieldValue.serverTimestamp() } });
      return { saved: true, seller };
    }

    if (action === "configure-terms") {
      const partner = await partnerRef.get();
      if (!partner.exists) fail("Cadastre-se como sócio primeiro.", "failed-precondition");
      const submitted = req.data?.terms || {};
      const model = submitted.model === "developer_direct" ? "developer_direct" : "orbita_standard";
      if (model === "orbita_standard") {
        const developerPercent = Number(submitted.developerPercent ?? 50);
        const sellerPercent = Number(submitted.sellerPercent ?? 0);
        if (!Number.isInteger(developerPercent) || !Number.isInteger(sellerPercent) ||
            developerPercent < 0 || sellerPercent < 0 || developerPercent + sellerPercent !== 50) {
          fail("A divisão do Time deve totalizar os 50% de participação do parceiro Órbita.");
        }
        const devProfile = await db.collection("developerContributors").doc(uid).get();
        if (!devProfile.exists || devProfile.get("status") !== "active") {
          fail("Ative primeiro um perfil de desenvolvedor Órbita para configurar a participação do desenvolvedor.", "failed-precondition");
        }
        if (sellerPercent > 0 && partner.get("sellerProfile.enabled") !== true) {
          fail("Habilite o perfil de vendedor Órbita antes de atribuir a participação do vendedor.", "failed-precondition");
        }
        const majoritaryRole = ["developer", "seller"].includes(submitted.majoritaryRole)
          ? submitted.majoritaryRole : "developer";
        if ((majoritaryRole === "seller" && sellerPercent < developerPercent) ||
            (majoritaryRole === "developer" && developerPercent < sellerPercent)) {
          fail("O majoritário precisa ter participação igual ou superior à do outro integrante.");
        }
        const terms = {
          ...DEFAULT_TERMS, model, developerPercent, sellerPercent, majoritaryRole,
          bonusReservePercent: 20, operationPercent: 30, customerPaysUsageCosts: false,
        };
        await partnerRef.update({ commercialTerms: { ...terms, updatedAt: FieldValue.serverTimestamp() } });
        return { saved: true, terms };
      }
      const devProfile = await db.collection("developerContributors").doc(uid).get();
      if (!devProfile.exists || devProfile.get("status") !== "active") {
        fail("Ative primeiro seu perfil de desenvolvedor Órbita para configurar o modelo direto.", "failed-precondition");
      }
      const developerPercent = Number(submitted.developerPercent);
      const sellerPercent = Number(submitted.sellerPercent);
      if (!Number.isInteger(developerPercent) || !Number.isInteger(sellerPercent) ||
          developerPercent < 0 || sellerPercent < 0 || developerPercent + sellerPercent !== 100) {
        fail("A participação do desenvolvedor e do vendedor precisa somar 100%.");
      }
      const majoritaryRole = ["developer", "seller"].includes(submitted.majoritaryRole)
        ? submitted.majoritaryRole
        : "developer";
      if (majoritaryRole === "seller" && sellerPercent < developerPercent) {
        fail("O vendedor só pode ser majoritário quando sua participação for igual ou maior que a do desenvolvedor.");
      }
      if (majoritaryRole === "developer" && developerPercent < sellerPercent) {
        fail("O desenvolvedor só pode ser majoritário quando sua participação for igual ou maior que a do vendedor.");
      }
      const terms = {
        model,
        majoritaryRole,
        developerPercent,
        sellerPercent,
        bonusReservePercent: 0,
        operationPercent: 0,
        customerPaysUsageCosts: true,
      };
      await partnerRef.update({ commercialTerms: { ...terms, updatedAt: FieldValue.serverTimestamp() } });
      return { saved: true, terms };
    }

    if (action === "contact") {
      const sellerUid = req.data?.sellerUid;
      if (!validUid(sellerUid) || sellerUid === uid) fail("Selecione um representante válido.");
      const [sellerSnap, customerSnap] = await Promise.all([
        db.collection("partners").doc(sellerUid).get(),
        db.doc("users/" + uid).get(),
      ]);
      if (!sellerSnap.exists) fail("Este representante não está disponível.", "not-found");
      const seller = { ...DEFAULT_SELLER, ...(sellerSnap.get("sellerProfile") || {}) };
      if (seller.enabled !== true || seller.inAppEnabled !== true ||
          ["inactive_unpaid", "canceled_by_customer"].includes(sellerSnap.get("status"))) {
        fail("Este representante não recebe mensagens pelo Órbita.", "failed-precondition");
      }
      const name = cleanText(req.data?.name, 80, true);
      const email = cleanText(req.data?.email, 254, true).toLowerCase();
      if (!validEmail(email)) fail("Informe um e-mail válido para que o representante possa responder.");
      const phone = cleanText(req.data?.phone || "", 20);
      if (phone && !validPhone(phone)) fail("Informe um telefone com DDD válido.");
      const message = cleanText(req.data?.message, 2000, true);
      const quote = req.data?.quote && typeof req.data.quote === "object" ? req.data.quote : {};
      const quoteSummary = cleanText(quote.summary || "", 4000);
      const conversationRef = db.collection("partnerSalesConversations").doc();
      const userName = customerSnap.get("name") || req.auth.token.name || name;
      await conversationRef.create({
        sellerUid,
        customerUid: uid,
        customerName: name,
        customerEmail: email,
        customerPhone: phone,
        customerAccountName: cleanText(userName, 80),
        subject: "Consulta de plano Órbita",
        industry: cleanText(quote.industry || "", 80),
        estimatedMonthlyCents: Number.isSafeInteger(quote.monthlyCents) ? Math.min(100000000, Math.max(0, quote.monthlyCents)) : null,
        quoteSummary,
        status: "open",
        unreadBySeller: true,
        unreadByCustomer: false,
        lastMessage: message,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      await conversationRef.collection("messages").add({
        senderUid: uid,
        senderRole: "customer",
        senderName: name,
        body: message,
        createdAt: FieldValue.serverTimestamp(),
      });
      let notified = 0;
      if (seller.pushEnabled === true) {
        try {
          notified = await notifySeller(
            db,
            sellerUid,
            "Nova consulta comercial Órbita",
            name + " enviou uma consulta sobre planos.",
            conversationRef.id,
          );
        } catch (error) {
          console.error("partnerMarketplace push failed", {
            code: error?.code || "unknown",
            message: error?.message || String(error),
          });
        }
      }
      return { sent: true, conversationId: conversationRef.id, notifiedDevices: notified };
    }

    if (action === "inbox") {
      const partner = await partnerRef.get();
      if (!partner.exists || !collaborationProfiles(partner.get("profiles")).commercial || partner.get("sellerProfile.enabled") !== true ||
          partner.get("sellerProfile.inAppEnabled") !== true) {
        fail("Ative o recebimento de mensagens na página Vendas Órbita.", "failed-precondition");
      }
      const snapshot = await db.collection("partnerSalesConversations")
        .where("sellerUid", "==", uid)
        .limit(100)
        .get();
      return {
        conversations: snapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() }))
          .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0)),
      };
    }

    if (action === "my-conversations") {
      const snapshot = await db.collection("partnerSalesConversations")
        .where("customerUid", "==", uid).limit(100).get();
      return { conversations:snapshot.docs.map(doc => ({id:doc.id,...doc.data()}))
        .sort((a,b)=>(b.updatedAt?.toMillis?.()||0)-(a.updatedAt?.toMillis?.()||0)) };
    }

    if (action === "messages") {
      const conversationId = cleanText(req.data?.conversationId, 128, true);
      const conversation = await db.collection("partnerSalesConversations").doc(conversationId).get();
      if (!conversation.exists || ![conversation.get("sellerUid"), conversation.get("customerUid")].includes(uid)) {
        fail("A consulta não foi encontrada para este perfil.", "not-found");
      }
      const messages = await conversation.ref.collection("messages").orderBy("createdAt", "asc").limit(100).get();
      return { messages: messages.docs.map(doc => ({ id:doc.id, ...doc.data() })) };
    }

    if (action === "mark-read" || action === "reply") {
      const conversationId = cleanText(req.data?.conversationId, 128, true);
      const conversationRef = db.collection("partnerSalesConversations").doc(conversationId);
      const conversation = await conversationRef.get();
      if (!conversation.exists || ![conversation.get("sellerUid"), conversation.get("customerUid")].includes(uid)) {
        fail("A consulta não foi encontrada para este perfil.", "not-found");
      }
      const isSeller = conversation.get("sellerUid") === uid;
      if (action === "mark-read") {
        await conversationRef.update(isSeller ? { unreadBySeller:false } : { unreadByCustomer:false });
        return { saved: true };
      }
      const body = cleanText(req.data?.message, 2000, true);
      const partner = isSeller ? await partnerRef.get() : null;
      const senderName = isSeller
        ? cleanText(partner.get("sellerProfile.displayName") || partner.get("contact.name") || "Representante", 80)
        : cleanText(conversation.get("customerName") || req.auth.token.name || "Cliente", 80);
      await conversationRef.collection("messages").add({
        senderUid: uid,
        senderRole: isSeller ? "seller" : "customer",
        senderName,
        body,
        createdAt: FieldValue.serverTimestamp(),
      });
      const update = {
        lastMessage: body,
        unreadBySeller: !isSeller,
        unreadByCustomer: isSeller,
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (isSeller && Number.isSafeInteger(req.data?.offerMonthlyCents) &&
          req.data.offerMonthlyCents >= 0 && req.data.offerMonthlyCents <= 100000000) {
        update.offeredMonthlyCents = req.data.offerMonthlyCents;
      }
      await conversationRef.update(update);
      if (isSeller && conversation.get("customerUid")) {
        try { await notifySeller(db, conversation.get("customerUid"), "Resposta sobre seus planos Órbita", "Seu representante respondeu à consulta.", conversationId, "/#/planos"); }
        catch (error) { console.error("partnerMarketplace customer push failed", { code:error?.code || "unknown" }); }
      }
      return { saved: true, offeredMonthlyCents:update.offeredMonthlyCents ?? conversation.get("offeredMonthlyCents") ?? null };
    }

    if (action === "admin-overview") {
      if (!isPlatformOperator(req.auth.token)) fail("Acesso exclusivo da administração da plataforma.", "permission-denied");
      const [sellers, conversations] = await Promise.all([
        db.collection("partners").where("sellerProfile.enabled", "==", true).limit(500).get(),
        db.collection("partnerSalesConversations").limit(500).get(),
      ]);
      return {
        sellers: sellers.docs.map(doc => ({ uid: doc.id, ...publicSeller(doc.id, doc.data()) })),
        conversations: conversations.docs
          .map(doc => ({ id: doc.id, ...doc.data() }))
          .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0)),
      };
    }

    fail("Ação de marketplace inválida.");
  },
);
