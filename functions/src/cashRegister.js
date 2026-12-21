import { cashEmployeeReport } from "./domain/cashEmployeeReport.js";
import { cashBusinessDate, cashDateRange } from "./domain/cashPolicy.js";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore, Timestamp, FieldValue } from "firebase-admin/firestore";
import { cashBalances } from "./domain/cashRegister.js";
import { paymentChoices } from "./domain/paymentPrices.js";

const validMethod = id => typeof id === "string" && /^(cash|pix|debit_card|credit_card|custom-[a-z0-9-]{1,60})$/.test(id);
const validId = id => typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id);
function fail(message, code = "failed-precondition") { throw new HttpsError(code, message); }
function amount(value) {
  if (!Number.isSafeInteger(value) || value < 0 || value > 1e11) fail("Valor inválido.", "invalid-argument");
  return value;
}
function amounts(value, methods) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => !methods.includes(key))) fail("Formas de pagamento inválidas.");
  return Object.fromEntries(methods.map(key => [key, amount(value[key] ?? 0)]));
}
function note(value, required = false) {
  if (typeof value !== "string" || value.trim().length > 300 || (required && value.trim().length < 3))
    fail("Informe uma observação válida.");
  return value.trim();
}
function publicSession(session) {
  if (!session) return null;
  return session;
}

/** Conferência online do caixa por estabelecimento. Os lançamentos financeiros são somente leitura. */
export const cashRegister = onCall({ region:"southamerica-east1" }, async req => {
  if (!req.auth) fail("Entre na sua conta.", "unauthenticated");
  const { tenantId, operation, sessionId, requestId } = req.data || {};
  if (typeof tenantId !== "string" || !/^[\w-]{1,128}$/.test(tenantId)) fail("Empresa inválida.", "invalid-argument");
  if (!["inspect", "history", "report", "open", "move", "close"].includes(operation)) fail("Operação inválida.", "invalid-argument");
  const db = getFirestore(), tenant = db.doc("tenants/" + tenantId);
  const current = tenant.collection("cashRegister").doc("current");
  if (operation === "report") {
    const [ts, ms] = await db.getAll(tenant, tenant.collection("members").doc(req.auth.uid));
    const settings = ts.data(), member = ms.data();
    if (!settings || settings.archived || !member?.active || member.role === "seller" ||
        !(member.role === "owner" || member.permissions?.includes("finance.manage")) ||
        (Array.isArray(settings.enabledModules) && !settings.enabledModules.includes("finance")))
      fail("Sem permissão para consultar o caixa.", "permission-denied");
    let range;
    try { range = cashDateRange(req.data.from, req.data.to); } catch (error) { fail(error.message); }
    const [sales, closed, currentDoc] = await Promise.all([
      tenant.collection("sales").where("date", ">=", range.start).where("date", "<", range.end).limit(5001).get(),
      tenant.collection("cashRegisterHistory").where("closedAt", ">=", range.start).limit(1001).get(),
      current.get()
    ]);
    if (sales.size > 5000 || closed.size > 1000) fail("Selecione um período menor para consultar a equipe.");
    const sessions = closed.docs.map(d => d.data());
    if (currentDoc.exists && currentDoc.data().status === "open") sessions.push(currentDoc.data());
    const rows = cashEmployeeReport(sales.docs.map(d => d.data()), sessions, req.data.from, req.data.to, cashBusinessDate);
    if (rows.length > 100) fail("Selecione um período com até 100 funcionários.");
    const members = rows.length ? await db.getAll(...rows.map(row => tenant.collection("members").doc(row.uid))) : [];
    return { rows:rows.map((row, i) => ({ ...row, name:members[i].get("name") || row.uid })),
      labels:Object.fromEntries(paymentChoices([], settings).map(row => [row.id, row.label])) };
  }
  if (operation === "history") {
    const [ts, ms] = await db.getAll(tenant, tenant.collection("members").doc(req.auth.uid));
    const settings = ts.data(), member = ms.data();
    if (!settings || settings.archived || !member?.active || member.role === "seller" ||
        !(member.role === "owner" || member.permissions?.includes("finance.manage")) ||
        (Array.isArray(settings.enabledModules) && !settings.enabledModules.includes("finance")))
      fail("Sem permissão para consultar fechamentos.", "permission-denied");
    let range;
    try { range = cashDateRange(req.data.from, req.data.to); } catch (error) { fail(error.message); }
    const page = req.data.page ?? 1;
    if (!Number.isSafeInteger(page) || page < 1 || page > 1000) fail("Página inválida.");
    const query = tenant.collection("cashRegisterHistory").where("closedAt", ">=", range.start)
      .where("closedAt", "<", range.end).orderBy("closedAt", "desc").limit(1001);
    const snapshot = await query.get();
    if (snapshot.size > 1000) fail("Há mais de 1.000 fechamentos no período. Selecione um intervalo menor.");
    const rows = snapshot.docs.map(doc => doc.data());
    const summary = {};
    for (const row of rows) for (const id of Object.keys(row.counted || {})) {
      const total = summary[id] ||= { label:row.labels?.[id] || id, expected:0, counted:0, difference:0 };
      total.expected += row.balances?.[id]?.expected || 0;
      total.counted += row.counted[id] || 0;
      total.difference += row.difference?.[id] || 0;
    }
    return { history:rows.slice((page-1)*20, page*20), summary, total:rows.length, pages:Math.max(1, Math.ceil(rows.length/20)) };
  }
  const result = await db.runTransaction(async tx => {
    const [ts, ms, cs] = await tx.getAll(tenant, tenant.collection("members").doc(req.auth.uid), current);
    const settings = ts.data(), member = ms.data(), session = cs.data() || null;
    if (!settings || settings.archived || !member?.active || member.role === "seller" ||
        !(member.role === "owner" || member.permissions?.includes("finance.manage")) ||
        (Array.isArray(settings.enabledModules) && !settings.enabledModules.includes("finance")))
      fail("Sem permissão para controlar o caixa.", "permission-denied");
    const labels = Object.fromEntries(paymentChoices([], settings).filter(row => validMethod(row.id)).map(row => [row.id, row.label]));
    const methods = Object.keys(labels);
    if (operation === "open") {
      if (!validId(requestId)) fail("Identificador inválido.");
      if (session?.sessionId === requestId) return { ok:true };
      if (session?.status === "open") fail("Já existe um caixa aberto.");
      if (!methods.length) fail("Configure uma forma de pagamento.");
      tx.set(current, { sessionId:requestId, status:"open", openedAt:new Date().toISOString(), businessDate:cashBusinessDate(), openedBy:req.auth.uid,
        opening:amounts(req.data.opening, methods), labels, movements:[] });
      tx.update(tenant, { workspaceRevision:FieldValue.increment(1) });
      return { ok:true };
    }
    let balances = {}, allMethods = methods;
    if (session?.status === "open") {
      const businessDay = session.businessDate || cashBusinessDate(session.openedAt);
      const end = new Date(cashDateRange(businessDay, businessDay).end);
      const query = tenant.collection("entries").where("createdAt", ">=", Timestamp.fromDate(new Date(session.openedAt)))
        .where("createdAt", "<", Timestamp.fromDate(end)).limit(5001);
      const entries = await tx.get(query);
      if (entries.size > 5000) fail("Caixa com mais de 5.000 lançamentos. Solicite revisão antes de continuar.");
      const rows = entries.docs.map(doc => doc.data());
      Object.assign(labels, session.labels || {});
      for (const row of rows) if (validMethod(row.method) && !labels[row.method]) labels[row.method] = row.method;
      balances = cashBalances(session.opening, rows, session.movements);
      allMethods = [...new Set([...Object.keys(labels), ...Object.keys(balances)])];
      for (const id of allMethods) balances[id] ||= { opening:0, income:0, expense:0, deposits:0, withdrawals:0, expected:0 };
    }
    if (operation === "inspect") return { session:publicSession(session), labels, balances, methods:allMethods };
    if (!session || session.sessionId !== sessionId || session.status !== "open") fail("O caixa mudou. Atualize a conferência.");
    if (operation === "move") {
      if ((session.businessDate || cashBusinessDate(session.openedAt)) !== cashBusinessDate())
        fail("Feche o caixa do dia anterior antes de registrar movimentações.");
      if (!validId(requestId) || !validMethod(req.data.method) || !allMethods.includes(req.data.method) ||
          !["deposit", "withdrawal"].includes(req.data.kind)) fail("Movimentação inválida.");
      if (session.movements.some(row => row.id === requestId)) return { ok:true };
      if (session.movements.length >= 200) fail("Limite de movimentações do caixa atingido.");
      const value = amount(req.data.amount);
      if (!value || (req.data.kind === "withdrawal" && value > balances[req.data.method].expected))
        fail("Valor indisponível para retirada.");
      tx.update(current, { movements:[...session.movements, { id:requestId, kind:req.data.kind,
        method:req.data.method, amount:value, note:note(req.data.note, true), actorUid:req.auth.uid,
        date:new Date().toISOString() }] });
      tx.update(tenant, { workspaceRevision:FieldValue.increment(1) });
      return { ok:true };
    }
    if (!req.data.counted || allMethods.some(id => !Object.hasOwn(req.data.counted, id)))
      fail("Informe a conferência de todas as formas.");
    const counted = amounts(req.data.counted, allMethods);
    if (!req.data.expected || allMethods.some(id => req.data.expected[id] !== balances[id].expected))
      fail("Os valores mudaram. Atualize os saldos antes de fechar.");
    const difference = Object.fromEntries(allMethods.map(id => [id, counted[id] - balances[id].expected]));
    const closed = { ...session, status:"closed", closedAt:new Date().toISOString(), closedBy:req.auth.uid,
      balances, labels, counted, difference, note:note(req.data.note || "", Object.values(difference).some(n => n !== 0)) };
    tx.set(current, closed);
    tx.set(tenant.collection("cashRegisterHistory").doc(session.sessionId), closed);
    tx.update(tenant, { workspaceRevision:FieldValue.increment(1) });
    return { ok:true };
  });
  if (operation !== "inspect") return result;
  return result;
});
