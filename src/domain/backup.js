import { validateMenu } from "./menus.js";
import { validateStorefront } from "./storefront.js";
import { PERMISSIONS } from "./policy.js";
import { backupSettings, backupPaymentMethod, EMPLOYEE_ROLES, validateSpecializedBackup } from "../../functions/src/domain/backupCoverage.js";
/** Somente dados operacionais da unidade. Credenciais, plano, proprietário e outras empresas ficam fora. */
export const BACKUP_COLLECTIONS = [
  "products",
  "customers",
  "suppliers",
  "sales",
  "movements",
  "entries",
  "employees",
  "customerLedger",
  "employeeLedger",
  "imports",
  "receipts",
  "tables",
  "menus",
  "properties",
  "serviceVisits",
  "appointments",
  "loyaltyVisits",
  "cashRegister",
  "cashRegisterHistory",
];
const integer = (n, signed = false) =>
  Number.isSafeInteger(n) && (signed || n >= 0) && Math.abs(n) <= 1e14;
function fail(message) {
  throw new Error("Backup inválido: " + message);
}
/** Valida formato e invariantes antes de substituir qualquer dado. Não importa identidades ou privilégios globais. */
export function validateBackup(input) {
  if (input?.format !== "orbita-backup-v1" || !input.data || !input.createdAt)
    fail("formato não reconhecido.");
  const d = structuredClone(input.data);
  if (input.source?.scope === "firebase-manual") validateSpecializedBackup(d.specializedGroups);
  else if (d.specializedGroups !== undefined) fail("cobertura especializada não identificada.");
  d.cashRegister ||= [];
  d.cashRegisterHistory ||= [];
  d.tables ||= [];
  d.menus ||= [];
  d.receipts ||= []; // Backups anteriores não possuíam entradas de nota.
  d.employeeLedger ||= []; // Backups anteriores não possuíam extrato de vales.
  for (const key of ["properties", "serviceVisits", "appointments", "loyaltyVisits"]) d[key] ||= [];
  for (const key of BACKUP_COLLECTIONS) {
    if (!Array.isArray(d[key]) || d[key].length > 20000) fail("coleção " + key);
    const ids = new Set();
    for (const row of d[key]) {
      if (
        !row ||
        typeof row !== "object" ||
        typeof row.id !== "string" ||
        !row.id ||
        ids.has(row.id)
      )
        fail("ID ausente/repetido em " + key);
      ids.add(row.id);
    }
  }
  for (const menu of d.menus) validateMenu(menu, d.products);
  const named = ["products", "customers", "suppliers", "employees"];
  for (const key of named)
    for (const r of d[key])
      if (typeof r.name !== "string" || !r.name.trim()) fail("nome em " + key);
  for (const p of d.products)
    if (
      !integer(p.stock, true) ||
      !integer(p.price) ||
      !integer(p.cost ?? 0) ||
      !integer(p.minStock ?? 0) ||
      !integer(p.packSize) ||
      p.packSize < 1
    )
      fail("estoque/preço/embalagem.");
  const customers = new Set(d.customers.map((c) => c.id));
  for (const s of d.sales) {
    if (
      !integer(s.total) ||
      !["completed", "pending", "cancelled"].includes(s.status) ||
      !Number.isFinite(Date.parse(s.date)) ||
      (s.customerId && !customers.has(s.customerId))
    )
      fail("venda.");
    // Somente o histórico migrado admite lançamentos sem mercadorias.
    const paymentOnlyHistory =
      s.historical === true &&
      s.legacyPaymentOnly === true &&
      s.legacySource?.key &&
      s.payments?.some((p) => p.amount > 0);
    if (!Array.isArray(s.items) || (!s.items.length && !paymentOnlyHistory))
      fail("itens da venda.");
    for (const i of s.items)
      if (
        !integer(i.quantity) ||
        i.quantity < 1 ||
        !integer(i.unitPrice) ||
        !integer(i.total)
      )
        fail("item de venda.");
    for (const p of s.payments || [])
      if (
        !backupPaymentMethod(p.method) ||
        !integer(p.amount)
      )
        fail("pagamento.");
  }
  if (
    d.settings?.tablesEnabled != null &&
    typeof d.settings.tablesEnabled !== "boolean"
  )
    fail("modo de mesas.");
  for (const table of d.tables) {
    if (
      !["open", "closed", "cancelled"].includes(table.status) ||
      typeof table.nickname !== "string" ||
      !integer(table.total) ||
      !integer(table.version) ||
      !Array.isArray(table.items) ||
      !Array.isArray(table.payments) ||
      !Array.isArray(table.events)
    )
      fail("mesa.");
    for (const i of table.items)
      if (
        !integer(i.quantity) ||
        i.quantity < 1 ||
        !integer(i.unitPrice) ||
        !integer(i.total) ||
        i.total !== i.quantity * i.unitPrice
      )
        fail("item da mesa.");
    if (table.items.reduce((n, i) => n + i.total, 0) !== table.total)
      fail("total da mesa.");
    for (const p of table.payments)
      if (
        !integer(p.amount) ||
        p.amount <= 0 ||
        !backupPaymentMethod(p.method) ||
        !p.payerName ||
        (p.customerId && !customers.has(p.customerId))
      )
        fail("pagamento da mesa.");
    if (table.payments.reduce((n, p) => n + p.amount, 0) > table.total)
      fail("excesso de pagamento na mesa.");
  }
  for (const sale of d.sales.filter((s) => s.allocations)) {
    const seen = new Set();
    for (const a of sale.allocations) {
      if (
        !customers.has(a.customerId) ||
        seen.has(a.customerId) ||
        !integer(a.amount) ||
        !integer(a.debt) ||
        !integer(a.outstanding) ||
        a.debt > a.amount
      )
        fail("rateio da mesa.");
      seen.add(a.customerId);
    }
  }
  for (const r of d.receipts) {
    if (
      !integer(r.total) ||
      !Array.isArray(r.lines) ||
      !r.lines.length ||
      !/^\d{4}-\d{2}-\d{2}$/.test(r.date)
    )
      fail("nota de entrada.");
    for (const line of r.lines)
      if (!integer(line.units) || line.units < 1 || !integer(line.amount))
        fail("item da nota.");
  }
  for (const e of d.employees)
    if (
      !EMPLOYEE_ROLES.includes(e.role) ||
      !Array.isArray(e.permissions) ||
      e.permissions.some((p) => !PERMISSIONS.includes(p))
    )
      fail("permissões de funcionário.");
  for (const e of d.entries)
    if (
      !integer(e.amount) ||
      !["income", "expense"].includes(e.kind) ||
      !["planned", "paid"].includes(e.status) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(e.due)
    )
      fail("lançamento financeiro.");
  for (const e of d.customerLedger)
    if (!customers.has(e.customerId) || !integer(e.amount, true))
      fail("conta de cliente.");
  for (const e of d.employeeLedger)
    if (!e.employeeUid || !["voucher", "payment"].includes(e.kind) || !integer(e.amount) || e.amount <= 0)
      fail("extrato de vales de funcionário.");
  if (
    !d.settings ||
    typeof d.settings.name !== "string" ||
    !["automatic", "approval"].includes(d.settings.salePolicy)
  )
    fail("configurações.");
  d.settings.loginMethods ??= ["email", "phone", "username"]; // Empresas antigas e transporte não gravavam este campo.
  if (
    !Array.isArray(d.settings.loginMethods) ||
    !d.settings.loginMethods.length ||
    d.settings.loginMethods.some(
      (m) => !["email", "phone", "username"].includes(m),
    )
  )
    fail("formas de acesso.");
  if (
    d.settings.logoId != null &&
    (typeof d.settings.logoId !== "string" ||
      (d.settings.logoId && !/^[a-f0-9-]{36}$/i.test(d.settings.logoId)))
  )
    fail("logo da empresa.");
  if (d.settings.publicSite) validateStorefront(d.settings.publicSite);
  try {
    new Intl.NumberFormat(d.settings.locale || "pt-BR", {
      style: "currency",
      currency: d.settings.currency || "BRL",
    });
  } catch {
    fail("moeda/localidade.");
  }
  d.settings = backupSettings(d.settings);
  return d;
}
/** Cria um documento restaurável, removendo campos derivados e qualquer credencial. */
export function makeBackup(data, source) {
  const clean = { settings: structuredClone(backupSettings(data.settings)) };
  if (source.scope === "firebase-manual") clean.specializedGroups = structuredClone(validateSpecializedBackup(data.specializedGroups));
  for (const key of BACKUP_COLLECTIONS)
    clean[key] = structuredClone(data[key] || []);
  clean.employees = clean.employees.map(
    ({ password: _password, credential: _credential, hasLocalPassword: _hasLocalPassword, uid: _uid, voiceProfile: _voiceProfile, voiceConsent: _voiceConsent, storeAccessUid: _storeAccessUid, storePasswordEnabled: _storePasswordEnabled, ...e }) => e,
  );
  return {
    format: "orbita-backup-v1",
    createdAt: new Date().toISOString(),
    source: {
      name: source.name,
      tenantId: source.tenantId,
      revision: source.revision || 0,
      ...(source.scope ? { scope:source.scope } : {}),
    },
    data: clean,
  };
}


