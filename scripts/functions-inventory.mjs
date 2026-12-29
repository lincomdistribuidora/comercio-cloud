import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inventorySummary } from "../src/domain/functionsInventoryGuide.js";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const project = "comercio-cloud", region = "southamerica-east1";
const targetDir = path.join(root,"temp","functions-inventory");
const receiptPath = path.join(targetDir,"receipts.json");
const run = (program,args) => execFileSync(program,args,{cwd:root,encoding:"utf8",maxBuffer:32*1024*1024}).trim();
const git = (...args) => run("git",args);
const gcloud = (...args) => {
  // Windows Cloud SDK installs a .cmd launcher; every argument is a fixed constant.
  const result=spawnSync(process.platform==="win32"?"gcloud.cmd":"gcloud",process.platform==="win32"?args.map(arg=>arg.startsWith("--format=")?'"'+arg+'"':arg):args,{cwd:root,encoding:"utf8",shell:process.platform==="win32",maxBuffer:32*1024*1024});
  if(result.status!==0) throw new Error("Não foi possível consultar o Google Cloud. Confira gcloud auth login e permissões de leitura.");
  return JSON.parse(result.stdout);
};
const hash = value=>createHash("sha256").update(value).digest("hex");
const indexPath="functions/src/index.js";
function snapshot(ref) {
  const commit = git("rev-parse",ref);
  const version = JSON.parse(git("show",commit+":package.json")).version;
  const date = git("show","-s","--format=%cI",commit);
  const files = new Map(git("ls-tree","-r",commit,"functions","firebase.json").split("\n").filter(Boolean).map(line=>{
    const [meta,name]=line.split("\t");return [name,meta.split(" ")[2]];
  }));
  const entry=git("show",commit+":"+indexPath);
  const common=[...files].filter(([name])=>name===indexPath||name==="firebase.json"||/^functions\/(package(?:-lock)?\.json|vendor\/)/.test(name)).sort();
  const functionEntries = new Map();
  for(const [,names,source] of entry.matchAll(/\bexport\s*\{([\s\S]*?)\}\s*from\s*["']([^"']+)["']/g)) {
    for(const token of names.split(",")) {
      const name=token.trim().split(/\s+as\s+/).at(-1);
      if(/^[A-Za-z_$][\w$]*$/.test(name))functionEntries.set(name,path.posix.join("functions/src",source));
    }
  }
  for(const [,name] of entry.matchAll(/\bexport\s+const\s+([A-Za-z_$][\w$]*)\s*=/g))functionEntries.set(name,indexPath);
  const cache=new Map();
  function dependencies(file,seen=new Set()) {
    if(seen.has(file)||!files.has(file))return seen;
    seen.add(file);
    // The index statically imports many shared modules; do not traverse re-exports for directly defined Functions.
    const source=cache.get(file)||git("show",commit+":"+file);cache.set(file,source);
    const imports=source.matchAll(/(?:\bimport\s+(?:[^;]*?\s+from\s*)?|\bimport\s*\()(["'])(\.[^"'\n]+)\1/g);
    for(const [, , relative] of imports)dependencies(path.posix.normalize(path.posix.join(path.posix.dirname(file),relative)),seen);
    if(file!==indexPath)for(const [,relative] of source.matchAll(/\bexport\s+(?:\{[^}]*\}|\*)\s*from\s*["'](\.[^"']+)["']/g))dependencies(path.posix.normalize(path.posix.join(path.posix.dirname(file),relative)),seen);
    return seen;
  }
  const functions=Object.fromEntries([...functionEntries].sort().map(([name,file])=>{
    const reachable=dependencies(file);
    // index is shared bootstrap; if its contents change, conservatively consider all endpoints.
    const fingerprint=hash(JSON.stringify([...new Map([...common,...[...reachable].map(name=>[name,files.get(name)])])].sort()));
    return [name,fingerprint];
  }));
  return {commit,version,date,functions};
}
function liveFunctions() {
  // Never import raw config, secrets, service accounts or URLs into the report.
  const raw=gcloud("functions","list","--v2","--regions="+region,"--project="+project,"--format=json(name,updateTime,state,serviceConfig.revision,buildConfig.runtime)");
  return Object.fromEntries(raw.map(item=>[item.name.split("/").at(-1),{updatedAt:item.updateTime||"",revision:item.serviceConfig?.revision||"",state:item.state||"",runtime:item.buildConfig?.runtime||""}]));
}
async function receipts() {
  try {return JSON.parse(await readFile(receiptPath,"utf8"));} catch(error) {if(error.code==="ENOENT")return {};throw error;}
}
async function main() {
  const args=process.argv.slice(2);
  await mkdir(targetDir,{recursive:true});
  // Remote refs must be explicitly current (git fetch origin --prune).
  const dev=snapshot("origin/dev"), main=snapshot("origin/main");
  const records=await receipts();
  if(args[0]==="--deploy") {
    const name=args[1];
    if(args.length!==2||!Object.hasOwn(main.functions,name))throw new Error("Informe uma Function exportada em origin/main.");
    const branch=git("branch","--show-current"), head=git("rev-parse","HEAD"), dirty=git("status","--porcelain");
    if(branch!=="main"||head!==main.commit||dirty)throw new Error(
      "Deploy exige main local limpa e igual à origin/main.\n"+
      "Branch: "+(branch||"(HEAD destacado)")+" · HEAD: "+head+" · origin/main: "+main.commit+
      (dirty?"\nArquivos pendentes:\n"+dirty:"")+
      "\nRevise git diff e git status. Preserve alterações legítimas em commit na branch DEV ou stash seletivo; não use reset/clean para contornar a proteção."
    );
    const before=liveFunctions()[name];
    const result=spawnSync(process.execPath,["scripts/deploy-functions-sequential.mjs","--name",name,"--project",project],{cwd:root,stdio:"inherit"});
    if(result.status!==0)throw new Error("Deploy falhou: nenhum recibo registrado.");
    const after=liveFunctions()[name];
    if(!after?.updatedAt||after.state!=="ACTIVE"||(before?.updatedAt===after.updatedAt&&before?.revision===after.revision))throw new Error("Deploy executado, mas não foi possível confirmar uma nova revisão ativa. Não foi criado recibo.");
    records[name]={commit:main.commit,version:main.version,fingerprint:main.functions[name],updatedAt:after.updatedAt,revision:after.revision};
    await writeFile(receiptPath,JSON.stringify(records,null,2)+"\n");
  } else if(args.length)throw new Error("Uso: npm run functions:inventory ou npm run functions:inventory -- --deploy NOME");
  const live=liveFunctions();
  const rows=[...new Set([...Object.keys(main.functions),...Object.keys(dev.functions),...Object.keys(live)])].sort().map(name=>{
    const remote=live[name], record=records[name];
    const verified=!!(remote&&record&&remote.state==="ACTIVE"&&remote.updatedAt&&remote.updatedAt===record.updatedAt&&remote.revision===record.revision);
    const status=!main.functions[name]?"outside-main":!remote?"missing":!verified?"unknown":record.fingerprint===main.functions[name]?"current":"pending";
    return {name,status,devChanged:dev.functions[name]!==main.functions[name],...remote,verified, deployedCommit:verified?record.commit:"",deployedVersion:verified?record.version:""};
  });
  const report={schema:1,project,region,generatedAt:new Date().toISOString(),dev:{commit:dev.commit,version:dev.version,date:dev.date},main:{commit:main.commit,version:main.version,date:main.date},rows};
  await writeFile(path.join(targetDir,"report.json"),JSON.stringify(report,null,2)+"\n");
  console.log("main: v"+main.version+" ("+main.commit.slice(0,8)+") · dev: v"+dev.version+" ("+dev.commit.slice(0,8)+")");
  console.table(rows.map(({name,status,devChanged,updatedAt,deployedVersion})=>({name,status,devChanged,updatedAt,deployedVersion})));
  const summary=inventorySummary(rows);
  console.log("Total:",summary.total,"· Ativas:",summary.active,"· Com recibo válido:",summary.verified,"· Atualizadas:",summary.current,"· Pendentes:",summary.pending,"· Ausentes:",summary.missing,"· Sem comprovação:",summary.unknown,"· Fora da main:",summary.outsideMain);
  console.log("Versões vazias: não comprovadas, não necessariamente antigas. Uma versão anterior com assinatura compatível pode estar atualizada. Compare as dependências antes de publicar; não faça deploy geral apenas para preencher versões.");
  console.log("Relatório: temp/functions-inventory/report.json. Pendentes conhecidas:",rows.filter(row=>["pending","missing"].includes(row.status)).map(row=>row.name).join(", ")||"nenhuma");
  console.log("Sem comprovação:",rows.filter(row=>row.status==="unknown").map(row=>row.name).join(", ")||"nenhuma");
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
