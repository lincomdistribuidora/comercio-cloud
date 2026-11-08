import { createHash } from "node:crypto";
import { HttpsError } from "firebase-functions/v2/https";
import { AggregateField } from "firebase-admin/firestore";
import { id } from "./instagram/service.js";
import { publicStoreProjection } from "./domain/storefront.js";

export const routeKey = (path) =>
  createHash("sha256").update(path).digest("hex");
export function storeAccess(tid, settings) {
  const accountSlug =
    settings.accountSlug ||
    `conta-${createHash("sha256")
      .update(settings.ownerUid || tid)
      .digest("hex")
      .slice(0, 12)}`;
  const storeSlug = settings.storeSlug || `loja-${tid.toLowerCase()}`;
  return { accountSlug, storeSlug, path: `/${accountSlug}/${storeSlug}/login` };
}
export function publicPath(tid, settings) {
  return storeAccess(tid, settings).path.replace(/login$/, "home");
}
export function slug(value) {
  if (typeof value !== "string" || !/^[a-z0-9][a-z0-9-]{0,59}$/.test(value))
    throw new HttpsError(
      "invalid-argument",
      "Use até 60 letras minúsculas, números e hífens no endereço da loja.",
    );
  return value;
}
export async function workspaceSnapshot(db, req, meter) {
  if (!req.auth) throw new HttpsError("unauthenticated", "Entre na sua conta.");
  const tid = id(req.data?.tenantId),
    uid = req.auth.uid,
    tenant = db.doc(`tenants/${tid}`);
  const [ts, ms] = await Promise.all([
    tenant.get(),
    tenant.collection("members").doc(uid).get(),
  ]);
  meter.firestoreReads += 2;
  const settings = ts.data(),
    member = ms.data();
  if (!settings || settings.archived || member?.active !== true)
    throw new HttpsError("permission-denied", "Sem acesso à empresa.");
  meter.authorized = true;
  meter.tenantId = tid;
  meter.uid = uid;
  const names = ["products", "sales", "movements", "customers", "suppliers"];
  if (
    member.role === "owner" ||
    member.permissions?.includes("employees.manage")
  )
    names.push("employees");
  if (member.role === "owner" || member.permissions?.includes("properties.manage"))
    names.push("properties");
  if (member.role === "owner" || member.voucherEnabled === true || member.voucherHistoryEnabled === true)
    names.push("employeeLedger");
  if (member.role === "owner" || member.permissions?.includes("finance.manage"))
    names.push("entries", "customerLedger");
  const rows = await Promise.all(
    names.map(async (name) => {
      // O histórico financeiro do cliente precisa ser completo: o limite de 100
      // continua nas listas operacionais, mas não pode truncar vendas/extrato.
      const limit = name === "sales" || name === "customerLedger" || name === "employeeLedger" ? 20000 : 100;
      const collection = tenant.collection(name);
      let q;
      if (name === "properties" && member.role !== "owner") {
        q = await collection.where("brokerUid", "==", uid).limit(limit).get();
      } else if (name === "employeeLedger" && member.role !== "owner") {
        if (typeof collection.where === "function") {
          q = await collection.where("employeeUid", "==", uid).limit(limit).get();
        } else {
          // Compatibilidade com adaptadores/testes sem suporte a where().
          const all = await collection.orderBy("createdAt", "desc").limit(limit).get();
          q = {
            size: all.docs.filter((doc) => doc.data().employeeUid === uid).length,
            docs: all.docs.filter((doc) => doc.data().employeeUid === uid),
          };
        }
      } else {
        q = await collection.orderBy("createdAt", "desc").limit(limit).get();
      }
      meter.firestoreReads += Math.max(1, q.size);
      return [name, q.docs.map((d) => ({ ...d.data(), id: d.id }))];
    }),
  );
  const salesCollection = tenant.collection("sales");
  const productsCollection = tenant.collection("products");
  let completedRevenue = 0;
  let completedSalesCount = 0;
  let pendingSalesCount = 0;
  let productsCount = 0;
  if (
    typeof salesCollection.where === "function" &&
    typeof productsCollection.count === "function"
  ) {
    const [salesAggregate, pendingAggregate, productsAggregate] = await Promise.all([
      salesCollection.where("status", "==", "completed")
        .aggregate({ revenue: AggregateField.sum("total"), count: AggregateField.count() }).get(),
      salesCollection.where("status", "==", "pending").count().get(),
      productsCollection.count().get(),
    ]);
    const totals = salesAggregate.data();
    completedRevenue = totals.revenue || 0;
    completedSalesCount = totals.count || 0;
    pendingSalesCount = pendingAggregate.data().count || 0;
    productsCount = productsAggregate.data().count || 0;
    meter.firestoreReads += 3;
  } else {
    // Compatibilidade com o Firestore em memória usado nos testes.
    const [salesSnapshot, productsSnapshot] = await Promise.all([
      salesCollection.get(),
      productsCollection.get(),
    ]);
    for (const doc of salesSnapshot.docs) {
      const sale = doc.data();
      if (sale.status === "completed") {
        completedRevenue += Number(sale.total) || 0;
        completedSalesCount++;
      } else if (sale.status === "pending") {
        pendingSalesCount++;
      }
    }
    productsCount = productsSnapshot.size;
    meter.firestoreReads += 2;
  }
  const overview = {
    ...(member.role === "owner" || member.permissions?.includes("finance.manage")
      ? { completedRevenue }
      : {}),
    completedSalesCount,
    pendingSalesCount,
    productsCount,
  };
  const usage =
    member.role === "owner"
      ? await tenant.collection("metrics").doc("usage").get()
      : null;
  if (usage) meter.firestoreReads++;
  const result = Object.fromEntries(rows);
  // Listas operacionais de catálogo/contatos permanecem limitadas a 100 registros;
  // vendas e movimentações financeiras do cliente são carregadas com histórico ampliado.
  if (result.customerLedger) {
    const present = new Set(result.customerLedger.map((r) => r.id));
    for (const customer of result.customers) {
      if (!customer.legacyOpeningLedgerId || present.has(customer.legacyOpeningLedgerId)) continue;
      const ledger = await tenant.collection("customerLedger").doc(customer.legacyOpeningLedgerId).get();
      meter.firestoreReads++;
      if (ledger.exists) result.customerLedger.push({ ...ledger.data(), id: ledger.id });
    }
  }
  return {
    employees: [],
    entries: [],
    ...result,
    settings,
    overview,
    subscription: { storeAccess: storeAccess(tid, settings) },
    usage: usage?.data() || { commands: 0, writes: 0 },
  };
}
/** Lookup por caminho registrado, seguido de projeção explícita; nunca expõe documento de empresa inteiro. */
export async function readPublicStore(db, path, instagram, meter) {
  if (
    typeof path !== "string" ||
    !/^\/[a-z0-9-]{1,60}\/[a-z0-9-]{1,60}\/home$/.test(path)
  )
    return null;
  const route = await db.doc(`publicStoreRoutes/${routeKey(path)}`).get();
  meter.firestoreReads++;
  if (!route.exists) return null;
  const tid = id(route.data().tenantId),
    snap = await db.doc(`tenants/${tid}`).get();
  meter.firestoreReads++;
  const settings = snap.data();
  if (
    !settings ||
    settings.archived ||
    settings.publicSite?.enabled !== true ||
    publicPath(tid, settings) !== path
  )
    return null;
  meter.tenantId = tid;
  meter.uid = null;
  meter.authorized = true;
  const access = storeAccess(tid, settings);
  const result = publicStoreProjection({ id: tid, ...access }, settings, {
    products: [],
    menus: [],
  });
  if (result) result.instagram = await instagram.public(tid, meter);
  return result;
}
