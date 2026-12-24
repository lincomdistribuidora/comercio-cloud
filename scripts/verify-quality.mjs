import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { verifyDeveloperQuality } from "../src/domain/developerGuide.js";
const git = (...args) => execFileSync("git", args, { encoding:"utf8" }).trim();
try {
  const { version } = JSON.parse(await readFile("package.json", "utf8"));
  const report = JSON.parse(await readFile("temp/quality-reports/summary.json", "utf8"));
  const identity = { branch:git("branch","--show-current"), commit:git("rev-parse","HEAD"), version, dirty:Boolean(git("status","--porcelain")) };
  const verified = verifyDeveloperQuality(report, identity, process.argv.includes("--simulation") ? "simulation" : "assigned");
  console.log("Evidência local válida: " + verified.branch + " · " + verified.commit + " · v" + verified.version);
  console.log("Sonar: " + (verified.results.find(item=>item.name === "sonar").skipped ? "não executado (opcional)" : "scanner executado; confira o gate no Sonar"));
  console.log("Confira testes ignorados, teste funcional e Actions antes da PR.");
} catch (error) {
  console.error("Validação local: " + error.message + " Execute npm run quality:share novamente no commit correto.");
  process.exitCode = 1;
}
