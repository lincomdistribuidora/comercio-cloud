import { readFile } from "node:fs/promises";

const report = JSON.parse(await readFile("temp/quality-reports/development-quality-report.json", "utf8"));
const required = [
  ["ESLint", report.lint?.status],
  ["testes", report.checks?.tests],
  ["testes Functions", report.checks?.functionsTests],
  ["verificação Functions", report.checks?.functionsCheck],
  ["build", report.checks?.build],
  ["métricas do build", report.checks?.buildMetrics],
  ["auditoria de dependências", report.checks?.securityAudit],
];
if (process.env.SONAR_CONFIGURED === "true") required.push(["Sonar", report.sonar?.status]);
const failures = required.filter(([, status]) => !["success", "passed"].includes(status));
if (failures.length) {
  console.error("Quality gate reprovado: " + failures.map(([name, status]) => name + " (" + status + ")").join(", "));
  process.exit(1);
}
console.log("Quality gate aprovado.");
