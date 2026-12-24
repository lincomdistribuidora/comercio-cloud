import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "temp", "quality-reports");
await mkdir(outDir, { recursive: true });
const readJson = async file => { try { return JSON.parse(await readFile(path.join(outDir, file), "utf8")); } catch { return null; } };
const rootAudit = await readJson("npm-audit-root.json");
const functionsAudit = await readJson("npm-audit-functions.json");
const eslint = await readJson("eslint.json");
const sonarMetrics = await readJson("sonar-metrics.json");
const buildMetrics = await readJson("build-metrics.json");
const lintFindings = [];
let errors = 0; let warnings = 0;
if (Array.isArray(eslint)) {
  for (const file of eslint) {
    errors += Number(file.errorCount || 0);
    warnings += Number(file.warningCount || 0);
    for (const item of file.messages || []) {
      if (item.severity !== 1 && item.severity !== 2) continue;
      lintFindings.push({
        file: path.relative(root, file.filePath || "").replaceAll("\\", "/").slice(0, 180),
        line: Number.isSafeInteger(item.line) ? item.line : null,
        rule: String(item.ruleId || "parser").slice(0, 100),
        severity: item.severity,
        message: String(item.message || "").slice(0, 280),
      });
    }
  }
}
const auditsAvailable = Boolean(rootAudit?.metadata?.vulnerabilities && functionsAudit?.metadata?.vulnerabilities);
const countAudit = level => {
  const a = Number(rootAudit?.metadata?.vulnerabilities?.[level] || 0);
  const b = Number(functionsAudit?.metadata?.vulnerabilities?.[level] || 0);
  return auditsAvailable ? a + b : null;
};
const outcome = name => String(process.env[name] || "unknown").toLowerCase();
const sonarOutcome = process.env.SONAR_CONFIGURED === "true" ? outcome("SONAR_OUTCOME") : "not_configured";
const auditSucceeded = outcome("AUDIT_ROOT_OUTCOME") === "success" && outcome("AUDIT_FUNCTIONS_OUTCOME") === "success";
const runId = String(process.env.GITHUB_RUN_ID || "");
const runUrl = `https://github.com/lincomdistribuidora/comercio-cloud/actions/runs/${runId}`;
const packageJson = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
const report = {
  id: runId + "-" + String(process.env.GITHUB_RUN_ATTEMPT || "1"),
  createdAt: new Date().toISOString(),
  version: String(packageJson.version || ""),
  branch: String(process.env.GITHUB_REF_NAME || "dev").slice(0, 120),
  commit: String(process.env.GITHUB_SHA || "").slice(0, 40),
  runId,
  runUrl,
  lint: {
    status: outcome("LINT_OUTCOME"),
    errors: Array.isArray(eslint) ? errors : null,
    warnings: Array.isArray(eslint) ? warnings : null,
    findings: lintFindings.slice(0, 30),
  },
  buildMetrics: buildMetrics && Number.isSafeInteger(buildMetrics.totalBytes) ? {
    measuredAt: String(buildMetrics.measuredAt || ""),
    assetCount: Number(buildMetrics.assetCount || 0),
    totalBytes: buildMetrics.totalBytes,
    totalGzipBytes: Number(buildMetrics.totalGzipBytes || 0),
    javascript: buildMetrics.javascript || null,
    styles: buildMetrics.styles || null,
    largestAssets: Array.isArray(buildMetrics.largestAssets) ? buildMetrics.largestAssets.slice(0, 8) : [],
  } : null,
  checks: {
    buildMetrics: outcome("BUILD_METRICS_OUTCOME"),
    tests: outcome("TESTS_OUTCOME"),
    functionsTests: outcome("FUNCTIONS_TESTS_OUTCOME"),
    functionsCheck: outcome("FUNCTIONS_CHECK_OUTCOME"),
    build: outcome("BUILD_OUTCOME"),
    securityAudit: auditsAvailable ? (countAudit("critical") + countAudit("high") + countAudit("moderate") + countAudit("low") === 0 ? (auditSucceeded ? "passed" : "unknown") : "findings") : "unknown",
  },
  vulnerabilities: Object.fromEntries(["critical", "high", "moderate", "low"].map(level => [level, countAudit(level)])),
  sonar: { status: sonarOutcome, coverage: Number.isFinite(sonarMetrics?.coverage) && sonarMetrics.coverage >= 0 && sonarMetrics.coverage <= 100 ? sonarMetrics.coverage : null, qualityGate: String(sonarMetrics?.qualityGate || (sonarOutcome === "not_configured" ? "not_configured" : (sonarOutcome === "success" ? "coverage_not_returned" : sonarOutcome))) },
};
await writeFile(path.join(outDir, "development-quality-report.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(`Relatório agregado criado: ${outDir}/development-quality-report.json`);

