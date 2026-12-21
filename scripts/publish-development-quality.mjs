import { readFile } from "node:fs/promises";

// O workflow publica este arquivo como artifact. A branch protegida permanece intacta.
const report = JSON.parse(await readFile("temp/quality-reports/development-quality-report.json", "utf8"));
if (!report.id || !report.commit || !report.checks || !report.lint) {
  throw new Error("Relatório de qualidade incompleto.");
}
console.log("Relatório pronto para publicação como artifact: " + report.id);
