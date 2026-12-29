// Shared by the inventory UI and CLI. Statuses describe evidence, not deployment intent.
export const INVENTORY_STATUS_LABELS = Object.freeze({
  current: "Atualizada (recibo)",
  pending: "Deploy pendente",
  missing: "Não localizada",
  unknown: "Versão sem comprovação",
  "outside-main": "Fora da main",
});
export function inventorySummary(rows = []) {
  return {
    total:rows.length,
    active:rows.filter(row=>row.state==="ACTIVE").length,
    verified:rows.filter(row=>row.verified===true).length,
    current:rows.filter(row=>row.status==="current").length,
    pending:rows.filter(row=>row.status==="pending").length,
    missing:rows.filter(row=>row.status==="missing").length,
    unknown:rows.filter(row=>row.status==="unknown").length,
    outsideMain:rows.filter(row=>row.status==="outside-main").length,
  };
}
export function filterInventoryRows(rows, filter="all", search="") {
  const query=String(search).trim().toLowerCase();
  return rows.filter(row=>
    (!query || String(row.name).toLowerCase().includes(query)) &&
    (filter==="all" || (filter==="pending" ? ["pending","missing"].includes(row.status) :
      filter==="dev" ? row.devChanged===true : row.status===filter))
  );
}
// Generate only one candidate for an explicit, reviewed administrative decision.
// The script independently requires a clean main matching origin/main.
export function inventoryDeploymentCommand(row) {
  return row && ["pending","missing","unknown"].includes(row.status) &&
    typeof row.name==="string" && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(row.name) &&
    !row.name.includes("$")
    ? "npm run functions:inventory -- --deploy "+row.name
    : null;
}
export const INVENTORY_REPORT_PATH = "temp/functions-inventory/report.json";
export const INVENTORY_RECEIPTS_PATH = "temp/functions-inventory/receipts.json";
export const INVENTORY_REVIEW_PROMPT = "Analise o relatório sanitizado temp/functions-inventory/report.json do Órbita que vou anexar. Confira commit, versão e data da main/dev, Functions ativas, current, pending, missing, unknown e outside-main. Compare somente o código e as evidências de revisão disponíveis. Diferencie dependências compartilhadas de alterações diretas e sugira uma ordem de deploy granular para a administração, sem executar deploy, excluir Functions, alterar IAM ou inventar versões sem recibo. Informe quais precisam de investigação e como validar cada publicação. Não peça credenciais ou dados de clientes.";
