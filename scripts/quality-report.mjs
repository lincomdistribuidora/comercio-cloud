import { spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { zipSync } from "fflate";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const reportDir = path.join(root, "temp", "quality-reports");
const projectVersion = JSON.parse(await readFile(path.join(root, "package.json"), "utf8")).version;
await mkdir(reportDir, { recursive: true });
const share = process.argv.includes("--share");
const git = (...args) => {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  if (result.status !== 0) throw new Error("Não foi possível identificar o estado Git do relatório.");
  return result.stdout.trim();
};
const start = { branch: git("branch", "--show-current"), commit: git("rev-parse", "HEAD"), status: git("status", "--porcelain") };
// Remove only outputs that might otherwise be mistaken for results of this run.
await Promise.all(["summary.json", "eslint.json"].map(name => rm(path.join(reportDir, name), { force: true })));

const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const windows = process.platform === "win32";
const results = [];

async function execute(name, command, args, reportName) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    windowsHide: true,
    shell: windows && command.toLowerCase().endsWith(".cmd"),
    env: process.env,
    maxBuffer: 32 * 1024 * 1024,
  });
  const stdout = result.stdout || "";
  const stderr = result.stderr || "";
  const exitCode = typeof result.status === "number" ? result.status : 1;
  const combined = [
    `Command: ${command} ${args.join(" ")}`,
    `Exit code: ${exitCode}`,
    "",
    stdout,
    stderr ? `\n--- stderr ---\n${stderr}` : "",
    result.error ? String(result.error.message) : "",
  ].join("\n");
  results.push({ name, exitCode, report: reportName });
  await writeFile(path.join(reportDir, reportName), combined, "utf8");
  return { stdout, stderr, exitCode };
}

const eslintCli = path.join(root, "node_modules", "eslint", "bin", "eslint.js");
const eslintJsonPath = path.join(reportDir, "eslint.json");
const eslint = await execute(
  "eslint",
  process.execPath,
  [eslintCli, ".", "--format", "json", "--max-warnings", "0", "--output-file", eslintJsonPath],
  "eslint-console.txt",
);

await execute("i18n", npmCommand, ["run", "i18n:check"], "i18n.txt");
await execute("audit-root", npmCommand, ["audit", "--json"], "npm-audit-root.json");
await execute("audit-functions", npmCommand, ["audit", "--prefix", "functions", "--json"], "npm-audit-functions.json");

let lintSummary = { errors: null, warnings: null };
try {
  const parsed = JSON.parse(await readFile(eslintJsonPath, "utf8"));
  lintSummary = {
    errors: parsed.reduce((sum, file) => sum + file.errorCount, 0),
    warnings: parsed.reduce((sum, file) => sum + file.warningCount, 0),
  };
} catch {
  lintSummary.parseError = "O relatório JSON do ESLint não pôde ser interpretado.";
  if (eslint.exitCode === 0) {
    results.find((item) => item.name === "eslint").exitCode = 1;
  }
}

await execute("tests-root", npmCommand, ["test"], "tests-root.txt");
await execute("functions-check", npmCommand, ["--prefix", "functions", "run", "check"], "functions-check.txt");
await execute("tests-functions", npmCommand, ["--prefix", "functions", "test"], "tests-functions.txt");
const build = await execute("build-emulator", npmCommand, ["run", "build", "--", "--mode", "emulator"], "build-emulator.txt");
if (build.exitCode === 0) {
  await execute("build-metrics", process.execPath, [path.join(root, "scripts", "measure-build.mjs")], "build-metrics.txt");
} else {
  results.push({ name: "build-metrics", exitCode: null, skipped: true, report: "build-metrics.txt" });
  await writeFile(path.join(reportDir, "build-metrics.txt"), "Ignorado: o build não foi concluído.\n", "utf8");
}

const skipSonar = process.argv.includes("--skip-sonar");
if (process.env.SONAR_TOKEN && !skipSonar) {
  await execute("sonar", npmCommand, ["run", "sonar"], "sonar.txt");
} else {
  const reportName = "sonar.txt";
  await writeFile(
    path.join(reportDir, reportName),
    skipSonar ? "Não executado: opção --skip-sonar selecionada. Não representa aprovação do Sonar.\n" : "Não executado: SONAR_TOKEN não está definido. Configure o token apenas na sessão local e rode npm run quality:report novamente.\n",
    "utf8",
  );
  results.push({ name: "sonar", exitCode: null, skipped: true, report: reportName });
}

const summary = {
  simulation: process.argv.includes("--simulation"),
  createdAt: new Date().toISOString(),
  version: projectVersion,
  branch: start.branch,
  commit: start.commit,
  dirty: Boolean(start.status || git("status", "--porcelain")),
  changedDuringRun: start.branch !== git("branch", "--show-current") || start.commit !== git("rev-parse", "HEAD") || start.status !== git("status", "--porcelain"),
  lint: lintSummary,
  results,
};
await writeFile(path.join(reportDir, "summary.json"), JSON.stringify(summary, null, 2) + "\n", "utf8");

console.log("Relatórios de qualidade gravados em temp/quality-reports/");
for (const item of results) {
  const state = item.skipped ? "ignorado" : item.exitCode === 0 ? "OK" : `falhou (${item.exitCode})`;
  console.log(`- ${item.name}: ${state} → ${item.report}`);
}
if (share) {
  // Explicit allowlist: no environment files, emulator data, inventory receipts or historic logs.
  const files = {};
  for (const name of ["summary.json", ...results.map(item => item.report), ...(lintSummary.parseError ? [] : ["eslint.json"])]) {
    files[name] = new Uint8Array(await readFile(path.join(reportDir, name)));
  }
  const filename = "orbita-qualidade-" + summary.createdAt.replace(/[:.]/g, "-") + ".zip";
  await writeFile(path.join(reportDir, filename), zipSync(files));
  console.log("Pacote para análise: temp/quality-reports/" + filename);
  console.log("Revise o conteúdo antes de compartilhar: logs podem conter caminhos ou dados sensíveis.");
}
if (summary.dirty || summary.changedDuringRun) console.warn("Relatório de árvore local alterada ou modificada durante a execução; não certifica o commit. Refaça após commit, sem editar durante os testes.");
if (summary.dirty || summary.changedDuringRun || results.some((item) => item.exitCode !== null && item.exitCode !== 0)) process.exitCode = 1;

