import { readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = await readFile(path.join(root, "functions", "src", "index.js"), "utf8");
const exported = new Set();
for (const match of source.matchAll(/(?:^|\n)\s*export\s*\{([\s\S]*?)\}\s*from\s*["'][^"']+["'];?/g)) {
  for (const entry of match[1].split(",")) {
    const name = entry.trim().split(/\s+as\s+/).at(-1);
    if (name && /^[A-Za-z_$][\w$]*$/.test(name)) exported.add(name);
  }
}
for (const match of source.matchAll(/(?:^|\n)\s*export\s+(?:const|let|var|function|async function|class)\s+([A-Za-z_$][\w$]*)/g)) exported.add(match[1]);

const args = process.argv.slice(2);
const names = [];
let all = false;
let project = "comercio-cloud";
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === "--all") all = true;
  else if (args[i] === "--name") {
    if (!args[i + 1]) throw new Error("Informe o nome após --name.");
    names.push(args[++i]);
  } else if (args[i] === "--project") {
    if (!args[i + 1]) throw new Error("Informe o ID após --project.");
    project = args[++i];
  } else {
    throw new Error("Argumento não reconhecido: " + args[i]);
  }
}
if (!all && names.length === 0) {
  console.error("Uso: npm run deploy:function -- --name workspace --project comercio-cloud");
  console.error("     npm run deploy:functions -- --project comercio-cloud");
  process.exit(2);
}
if (all && names.length) throw new Error("Use --all ou --name, não os dois.");
if (!/^[A-Za-z0-9-]{4,40}$/.test(project)) throw new Error("ID de projeto Firebase inválido.");
const targets = all ? [...exported].sort() : [...new Set(names)];
const unknown = targets.filter(name => !exported.has(name));
if (unknown.length) throw new Error("Function não exportada em functions/src/index.js: " + unknown.join(", "));
if (!targets.length) throw new Error("Nenhuma Function exportada foi encontrada.");

console.log(`Projeto Firebase selecionado: ${project}`);
console.log(`Publicação sequencial: ${targets.length} Function(s); o processo para na primeira falha.\n`);
for (let index = 0; index < targets.length; index += 1) {
  const name = targets[index];
  console.log(`[ ${index + 1}/${targets.length} ] Publicando ${name}...`);
  const result = spawnSync(process.platform === "win32" ? "firebase.cmd" : "firebase", [
    "deploy", "--only", `functions:orbita:${name}`, "--project", project,
  ], { cwd: root, stdio: "inherit", shell: process.platform === "win32", windowsHide: true });
  if (result.error || result.status !== 0) {
    console.error(`Deploy interrompido em ${name}. Nenhuma Function seguinte foi iniciada.`);
    process.exit(typeof result.status === "number" ? result.status : 1);
  }
}
console.log(`Deploy concluído: ${targets.length} Function(s) processada(s) sequencialmente.`);
