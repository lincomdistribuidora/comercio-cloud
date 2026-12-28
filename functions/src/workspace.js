import { publicRecruitmentEnabled, publicRecruitmentProjection } from "./domain/recruitment.js";
import { financialMonth, financialBreakdown } from "./domain/financialBreakdown.js";
import { cashAvailability, cashRequired } from "./domain/cashPolicy.js";
import { canViewSale } from "./domain/saleAccess.js";
import { sellerPageAllowed, sellerCollectionAllowed, sellerRecord, sellerSettings } from "./domain/sellerWorkspaceAccess.js";
import { tenantSectors } from "./domain/tenantSectors.js";
import { createHash } from "node:crypto";
import { HttpsError } from "firebase-functions/v2/https";
import { AggregateField, FieldPath } from "firebase-admin/firestore";
import { id } from "./instagram/service.js";
import { publicStoreProjection } from "./domain/storefront.js";
import { billingLifecycleStatus } from "./domain/billingLifecycle.js";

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
  const billing = settings.billing || settings.subscription || {};
  const lifecycle = billingLifecycleStatus(billing, Date.now());
  const accessUntil = billing.accessUntil?.toDate ? billing.accessUntil.toDate() : billing.accessUntil ? new Date(billing.accessUntil) : null;
  if (lifecycle.status === "canceled" || (lifecycle.status === "canceled_by_customer" && (!accessUntil || Date.now() > accessUntil.getTime())))
    throw new HttpsError("permission-denied", lifecycle.status === "canceled_by_customer" ? "Esta assinatura foi cancelada pelo cliente. O acesso ao período contratado foi encerrado." : "A assinatura está cancelada por falta de pagamento. Regularize a situação com a administração.");
  meter.authorized = true;
  meter.tenantId = tid;
  meter.uid = uid;
  if (req.data?.financialPeriod !== undefined) {
    if (member.role === "seller" || !(member.role === "owner" || member.permissions?.includes("finance.manage")) ||
        (Array.isArray(settings.enabledModules) && !settings.enabledModules.includes("finance")))
      throw new HttpsError("permission-denied", "Sem acesso ao relatório financeiro.");
    let range;
    try { range = financialMonth(req.data.financialPeriod); }
    catch (error) { throw new HttpsError("invalid-argument", error.message); }
    const entriesQuery = tenant.collection("entries").where("due", ">=", range.first).where("due", "<=", range.last).limit(5001);
    if (req.data.expensesOnly === true) {
      const page = req.data.expensePage ?? 1;
      if (!Number.isSafeInteger(page) || page < 1 || page > 100) throw new HttpsError("invalid-argument", "Página inválida.");
      const snap = await entriesQuery.get();
      meter.firestoreReads += Math.max(1, snap.size);
      if (snap.size > 5000) throw new HttpsError("failed-precondition", "Mais de 5.000 lançamentos no mês. Solicite revisão do período.");
      const expenses = snap.docs.filter(d => d.get("kind") === "expense").map(d => ({ id:d.id, ...d.data() }));
      return { expenses:expenses.slice((page-1)*50,page*50), total:expenses.length, pages:Math.max(1,Math.ceil(expenses.length/50)) };
    }
    const [sales, entries] = await Promise.all([
      tenant.collection("sales").where("date", ">=", range.first).where("date", "<", range.end).limit(5001).get(),
      entriesQuery.get()
    ]);
    meter.firestoreReads += Math.max(1,sales.size) + Math.max(1,entries.size);
    if (sales.size > 5000 || entries.size > 5000)
      throw new HttpsError("failed-precondition", "Mais de 5.000 registros no mês. Solicite revisão do relatório.");
    const records = entries.docs.map(d => ({ id:d.id, ...d.data() }));
    return { ...financialBreakdown(sales.docs.map(d => d.data()), records, req.data.financialPeriod),
      entries:records.map(({ id, description, amount, due, kind, category, status, method, supplierId, supplierName }) =>
        ({ id, description:description || "", amount, due, kind, category:category || "", status, ...(method ? { method } : {}),
          ...(supplierId ? { supplierId, supplierName:supplierName || "" } : {}) })) };
  }
  const revision = Number(settings.workspaceRevision) || 0;
  const page = typeof req.data?.page === "string" ? req.data.page : "overview";
  if (page !== "offline" && !sellerPageAllowed(member, page))
    throw new HttpsError("permission-denied", "Página indisponível para este perfil.");
  if (req.data?.checkOnly === true) return { revision };
  const industryModules = {
    human_resources: ["recruitment", "website", "team"],
    distributor: ["products", "sales", "stock", "customers", "suppliers", "team", "finance", "reports", "website", "menus", "employee_vouchers"],
    restaurant: ["products", "sales", "stock", "customers", "suppliers", "team", "finance", "reports", "website", "menus", "employee_vouchers"],
    snack_bar: ["products", "sales", "stock", "customers", "suppliers", "team", "finance", "reports", "website", "menus", "employee_vouchers"],
    tobacco_shop: ["products", "sales", "stock", "customers", "suppliers", "team", "finance", "reports", "website", "employee_vouchers"],
    independent_seller: ["products", "sales", "customers", "finance", "website"],
    real_estate: ["customers", "team", "finance", "reports", "website", "property_management"],
    real_estate_agent: ["customers", "team", "finance", "reports", "website", "property_management"],
    construction_company: ["products", "sales", "stock", "customers", "suppliers", "team", "finance", "reports", "website", "property_management"],
    barbershop: ["customers", "sales", "finance", "reports", "website"],
    phone_accessories: ["products", "sales", "stock", "customers", "suppliers", "team", "finance", "reports", "website"],
    public_transport: ["transport", "quality", "suppliers", "finance", "website", "team", "transport_planning", "transport_scheduling", "transport_workpoints", "transport_traffic_ops", "transport_traffic_admin", "transport_staff", "transport_fleet", "maintenance", "transport_communications", "transport_inspector_portal", "transport_driver_portal", "transport_collector_portal", "transport_video", "transport_legal"],
  };
  const optionalIndustryModules = { real_estate_agent: ["stock"], barbershop: ["services", "loyalty", "appointments", "team", "products", "stock", "suppliers"] };
  const sectors = tenantSectors(settings);
  const defaults = [...new Set(sectors.flatMap((sector) => industryModules[sector] || []))];
  const compatible = new Set([...defaults, ...sectors.flatMap((sector) => optionalIndustryModules[sector] || []), "quality", "recruitment"]);
  const modules = [...new Set(Array.isArray(settings.enabledModules) ? settings.enabledModules : defaults)]
    .filter((module) => compatible.has(module));
  const transportFeatureModules = ["transport_planning", "transport_scheduling", "transport_workpoints", "transport_traffic_ops", "transport_traffic_admin", "transport_staff", "transport_fleet", "maintenance", "transport_communications", "transport_inspector_portal", "transport_driver_portal", "transport_collector_portal", "transport_video", "transport_legal"];
  const hasGranularTransportModules = transportFeatureModules.some((module) => modules.includes(module));
  if (sectors.includes("public_transport") && modules.includes("transport") && !hasGranularTransportModules) {
    const legacyDefaults = {
      authority: ["transport_planning", "transport_scheduling", "transport_traffic_admin", "transport_staff", "transport_fleet", "transport_communications"],
      union: ["transport_staff", "transport_communications"],
      operator: transportFeatureModules,
    };
    for (const module of legacyDefaults[settings.transportProfile?.customerType] || legacyDefaults.operator)
      if (compatible.has(module) && !modules.includes(module)) modules.push(module);
    for (const module of ["quality", "suppliers", "finance", "website"])
      if (compatible.has(module) && !modules.includes(module)) modules.push(module);
  }
  if (!settings.moduleSelectionVersion && compatible.has("employee_vouchers") && modules.includes("team") && !modules.includes("employee_vouchers")) modules.push("employee_vouchers");
  const effectiveSettings = sellerSettings(member, { ...settings, sectors, enabledModules: modules });
  const enabled = new Set(modules);
  const names = [];
  if (enabled.has("products")) names.push("products");
  if (enabled.has("sales")) names.push("sales");
  if (settings.tablesEnabled === true && enabled.has("sales")) names.push("tables");
  if (enabled.has("stock")) names.push("movements");
  if (enabled.has("customers")) names.push("customers");
  if (enabled.has("suppliers")) names.push("suppliers");
  if (member.role === "owner") names.push("audit");
  const canManageEmployees = member.role === "owner" || (Array.isArray(member.permissions) && (member.permissions.includes("employees.manage") || member.permissions.includes("transport.staff")));
  if ((enabled.has("team") || (sectors.includes("public_transport") && enabled.has("transport_staff"))) && canManageEmployees) names.push("employees");
  if (enabled.has("property_management") && (member.role === "owner" || member.permissions?.includes("properties.manage"))) names.push("properties");
  if (enabled.has("employee_vouchers") && (member.role === "owner" || member.voucherEnabled === true || member.voucherHistoryEnabled === true)) names.push("employeeLedger");
  if (enabled.has("finance") && (member.role === "owner" || member.permissions?.includes("finance.manage"))) {
    names.push("entries", "customerLedger");
    if (!names.includes("suppliers")) names.push("suppliers");
  }
  if (enabled.has("services")) names.push("serviceVisits");
  if (enabled.has("loyalty")) names.push("loyaltyVisits");
  if (enabled.has("appointments")) names.push("appointments");
  const canAdjustStock = member.role === "owner" || member.permissions?.includes("stock.adjust");
  if (enabled.has("stock") && canAdjustStock) names.push("receipts");
  if (enabled.has("menus") && (member.role === "owner" || member.permissions?.includes("website.manage"))) names.push("menus");
  if (page === "sales") {
    const current = await tenant.collection("cashRegister").doc("current").get();
    meter.firestoreReads++;
    effectiveSettings.cashRegisterRequired = cashRequired(settings);
    effectiveSettings.cashRegisterStatus = { ...cashAvailability(current.data(), new Date()), policyVersion:settings.cashPolicyVersion || 0 };
  }
  if (member.role === "seller") {
    for (let i = names.length - 1; i >= 0; i--)
      if (!sellerCollectionAllowed(member, names[i])) names.splice(i, 1);
  }
  // Cópia offline paginada e autorizada pelo mesmo vínculo da sessão.
  if (page === "offline") {
    const name = req.data?.collection;
    const accessSignature = createHash("sha256").update(JSON.stringify({
      role:member.role, permissions:member.permissions || [], modules, sellerViewAllSales:settings.sellerViewAllSales === true, voucherEnabled:member.voucherEnabled === true,
      voucherHistoryEnabled:member.voucherHistoryEnabled === true,
    })).digest("hex");
    const base = { revision, accessSignature, settings:effectiveSettings, subscription:{ storeAccess:storeAccess(tid,settings) } };
    if (!name) return { ...base, collections:names };
    if (!names.includes(name)) throw new HttpsError("permission-denied", "Coleção indisponível para este perfil.");
    const cursor = req.data?.cursor;
    if (cursor != null && (typeof cursor !== "string" || !/^[a-zA-Z0-9_-]{1,160}$/.test(cursor)))
      throw new HttpsError("invalid-argument", "Cursor inválido.");
    let query = tenant.collection(name);
    if ((name === "properties" && member.role !== "owner") || (name === "customers" && member.role === "broker"))
      query = query.where("brokerUid", "==", uid);
    if (name === "employeeLedger" && member.role !== "owner") query = query.where("employeeUid", "==", uid);
    query = query.orderBy(FieldPath.documentId()).limit(100);
    if (cursor) query = query.startAfter(cursor);
    const result = await query.get();
    meter.firestoreReads += Math.max(1,result.size);
    const records = result.docs.filter(doc => name !== "sales" || canViewSale(member, settings, doc.data(), uid)).map(doc => {
      const data = doc.data();
      if (name !== "employees") return sellerRecord(member, name, data, doc.id);
      const { password:_password, credential:_credential, voiceProfile:_voiceProfile, voiceConsent:_voiceConsent, ...safe } = data;
      return { ...safe, id:doc.id };
    });
    return { revision, accessSignature, records,
      nextCursor:result.size === 100 ? result.docs.at(-1).id : null };
  }
  const pageCollections = {
    overview: ["products", "properties", "sales"],
    communication: [],
    website: [],
    recruitment: [],
    menus: ["menus","products"],
    products: ["products"],
    properties: ["properties", "employees"],
    stock: ["products", "movements"],
    purchases: ["products", "suppliers", "movements", "receipts"],
    reports: ["properties", "employees", "products", "serviceVisits", "appointments", "receipts"],
    sales: ["sales", "customers", "products", "tables"],
    customers: ["customers", "customerLedger", "sales"],
    services: ["customers", "serviceVisits", "appointments", "employees"],
    loyalty: ["customers", "loyaltyVisits"],
    suppliers: ["suppliers"],
    team: ["employees", "audit"],
    vouchers: ["employees", "employeeLedger"],
    finance: ["entries", "suppliers"],
    expenses: ["suppliers"],
    backup: names,
  };
  const requestedNames = page === "backup"
    ? names
    : (pageCollections[page] || []).filter((name) => names.includes(name));
  const rows = await Promise.all(
    requestedNames.map(async (name) => {
      // StructuredQuery do Firestore permite no máximo 10.000 documentos por consulta.
      // Listas operacionais continuam limitadas a 100.
      const limit = name === "sales" ? (page === "overview" ? 8 : 10_000) : name === "customerLedger" || name === "employeeLedger" || name === "audit" ? 10_000 : 100;
      const collection = tenant.collection(name);
      if (["sales", "products"].includes(page) && name === "products") {
        const records = [];
        let cursor = null;
        do {
          let query = collection.orderBy(FieldPath.documentId()).limit(1000);
          if (cursor) query = query.startAfter(cursor);
          const batch = await query.get();
          meter.firestoreReads += Math.max(1, batch.size);
          records.push(...batch.docs.map(doc => sellerRecord(member, name, doc.data(), doc.id)));
          cursor = batch.size === 1000 ? batch.docs.at(-1).id : null;
        } while (cursor);
        return [name, records];
      }
      let q;
      if ((name === "properties" && member.role !== "owner") || (name === "customers" && member.role === "broker")) {
        if (typeof collection.where === "function") {
          q = await collection.where("brokerUid", "==", uid).limit(limit).get();
        } else {
          const all = await collection.orderBy("createdAt", "desc").limit(limit).get();
          const docs = all.docs.filter((doc) => doc.data().brokerUid === uid);
          q = { size: docs.length, docs };
        }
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
      return [name, q.docs.filter(d => name !== "sales" || canViewSale(member, settings, d.data(), uid)).map((d) => sellerRecord(member, name, d.data(), d.id))];
    }),
  );
  const salesCollection = tenant.collection("sales");
  const productsCollection = tenant.collection("products");
  let completedRevenue = 0;
  let completedSalesCount = 0;
  let pendingSalesCount = 0;
  let productsCount = 0;
  if (page === "overview" && (member.role !== "seller" || member.permissions?.includes("reports.view")) && enabled.has("sales") && enabled.has("products") &&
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
  } else if (page === "overview" && (member.role !== "seller" || member.permissions?.includes("reports.view")) && enabled.has("sales") && enabled.has("products")) {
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
    page === "usage" && member.role === "owner"
      ? await tenant.collection("metrics").doc("usage").get()
      : null;
  if (usage) meter.firestoreReads++;
  const result = Object.fromEntries(rows);
  // Listas operacionais de catálogo/contatos permanecem limitadas a 100 registros;
  // vendas e movimentações financeiras do cliente são carregadas com histórico ampliado.
  if (result.customerLedger) {
    const present = new Set(result.customerLedger.map((r) => r.id));
    for (const customer of result.customers || []) {
      if (!customer.legacyOpeningLedgerId || present.has(customer.legacyOpeningLedgerId)) continue;
      const ledger = await tenant.collection("customerLedger").doc(customer.legacyOpeningLedgerId).get();
      meter.firestoreReads++;
      if (ledger.exists) result.customerLedger.push({ ...ledger.data(), id: ledger.id });
    }
  }
  return {
    ...result,
    revision,
    settings: effectiveSettings,
    ...(page === "overview" ? { overview } : {}),
    subscription: { storeAccess: storeAccess(tid, settings) },
    ...(page === "usage" && member.role === "owner"
      ? { usage: usage?.data() || { commands: 0, writes: 0 } }
      : {}),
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
  const billing = settings.billing || settings.subscription || {};
  const lifecycle = billingLifecycleStatus(billing, Date.now());
  const accessUntil = billing.accessUntil?.toDate ? billing.accessUntil.toDate() : billing.accessUntil ? new Date(billing.accessUntil) : null;
  if (lifecycle.status === "canceled" || (lifecycle.status === "canceled_by_customer" && (!accessUntil || Date.now() > accessUntil.getTime()))) return null;
  meter.tenantId = tid;
  meter.uid = null;
  meter.authorized = true;
  const access = storeAccess(tid, settings);
  const realEstate = Array.isArray(settings.sectors) && settings.sectors.some((sector) => ["real_estate", "real_estate_agent", "construction_company"].includes(sector)) && settings.enabledModules?.includes("property_management");
  const barbershop = settings.sectors?.includes("barbershop") && settings.enabledModules?.includes("services");
  let properties = [];
  if (realEstate) {
    const snapshot = await db.collection(`tenants/${tid}/properties`).where("published", "==", true).limit(100).get();
    meter.firestoreReads += Math.max(1, snapshot.size);
    properties = snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
  }
  const result = publicStoreProjection({ id: tid, ...access, sectors: settings.sectors }, settings, {
    products: [],
    menus: [],
    properties,
    services: barbershop ? settings.barbershop?.services || [] : [],
  });
  if (result) {
    result.instagram = await instagram.public(tid, meter);
    if (publicRecruitmentEnabled(settings)) {
      const recruitment = await db.doc(`tenants/${tid}/private/recruitment`).get();
      meter.firestoreReads++;
      try { result.recruitment = publicRecruitmentProjection(recruitment.data()); }
      catch { result.recruitment = null; }
    }
  }
  return result;
}
