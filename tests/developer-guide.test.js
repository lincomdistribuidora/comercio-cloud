import test from "node:test";
import assert from "node:assert/strict";
import { developerCommands, developerPrompt, formatDeveloperDate, quoteShell } from "../src/domain/developerGuide.js";
test("commands safely interpolate branch and directory for PowerShell, Git Bash, CMD and Unix",()=>{
  const branch="dev-orbita-yuri";
  assert.match(developerCommands("powershell","D:/Area de trabalho/Órbita",branch).update,/Set-Location -LiteralPath 'D:\/Area de trabalho\/Órbita'/);
  assert.match(developerCommands("gitbash","D:\\Área de trabalho",branch).update,/cd -- '\/d\/Área de trabalho'/);
  assert.match(developerCommands("cmd","D:\\Área de trabalho",branch).update,/cd \/d "D:\\Área de trabalho"/);
  assert.match(developerCommands("mac","/Users/te'st",branch).clone,/te'"'"'st/);
  assert.throws(()=>developerCommands("linux","/tmp","main"));
  assert.throws(()=>quoteShell("C:/%PATH%","cmd"));
  assert.match(developerPrompt(branch,"Corrija checkout"),/dev-orbita-yuri/);
  assert.equal(formatDeveloperDate("2026-12-22T15:27:00Z"),"22/12/2026 12:27:00");
});

test("quality import distinguishes wrong branch, dirty tree, missing steps and optional Sonar", async()=>{
  const {parseDeveloperQuality, QUALITY_STAGES, qualityPrompt}=await import("../src/domain/developerGuide.js");
  const branch="dev-orbita-yuri";
  const report={branch,commit:"a".repeat(40),version:"0.73.0",createdAt:"2026-12-22T15:00:00Z",dirty:false,changedDuringRun:false,lint:{errors:0,warnings:0},results:QUALITY_STAGES.map(name=>({name,exitCode:name==="sonar"?null:0,skipped:name==="sonar"}))};
  assert.equal(parseDeveloperQuality(report,branch).passed,true);
  assert.equal(parseDeveloperQuality({...report,dirty:true},branch).passed,false);
  assert.equal(parseDeveloperQuality({...report,dirty:undefined},branch).confirmed,false);
  assert.equal(parseDeveloperQuality({...report,results:report.results.slice(1)},branch).passed,false);
  assert.equal(parseDeveloperQuality({...report,lint:{errors:0,warnings:1}},branch).passed,false);
  assert.throws(()=>parseDeveloperQuality({...report,branch:"main"},branch),/Branch do relatório: main/);
  assert.throws(()=>parseDeveloperQuality({...report,commit:""},branch),/Commit/);
  assert.throws(()=>parseDeveloperQuality({rows:[]},branch),/summary.json/);
  assert.match(qualityPrompt(branch),/PR para dev, não main/);
  for(const terminal of ["powershell","gitbash","cmd","linux","mac"]) assert.match(developerCommands(terminal,"/tmp/orbita",branch).quality,/npm run quality:share/);
});

test("quality switches to the assigned branch and stops on failed preflight in all supported terminals",()=>{
  const branch="dev-orbita-yuridev";
  for(const terminal of ["powershell","gitbash","cmd","linux","mac"]){
    const command=developerCommands(terminal,"D:/Area de trabalho/Órbita",branch).quality;
    const ordered=["git status --short --branch","'status','--porcelain'","git fetch origin "+branch,"git switch "+branch,"git pull --ff-only origin "+branch,"'branch','--show-current'","git rev-parse HEAD","npm ci","npm ci --prefix functions","'status','--porcelain'","npm run quality:share"];
    let offset=0;
    for(const step of ordered){
      const index=command.indexOf(step,offset);
      assert.ok(index>=offset, terminal+": missing/out of order "+step);
      offset=index+step.length;
    }
    assert.doesNotMatch(command,/git (reset|clean|merge|push)|--force/);
    assert.match(command,terminal==="powershell"?/if \(-not \$\?\) \{ throw/:/&&/);
    assert.doesNotMatch(command,/!==/);
  }
});

test("local simulation starts demo services independently of an assigned GitHub branch",async()=>{
  const {developerLocalCommands}=await import("../src/domain/developerGuide.js");
  for(const terminal of ["powershell","gitbash","cmd","linux","mac"]){
    const local=developerLocalCommands(terminal,"D:/Area de trabalho/Órbita");
    assert.match(local.localInstall,/npm ci --prefix functions/);
    for(const command of [local.localInstall,local.env,local.emulator,local.app]) {
      assert.doesNotMatch(command,/git (switch|fetch|pull|push|merge|reset)|firebase deploy/);
    }
    assert.match(local.env,/\.env\.emulator\.example/);
    assert.match(local.emulator,/FUNCTIONS_DISCOVERY_TIMEOUT.*60/);
    assert.match(local.emulator,/firebase emulators:start --project demo-orbita-local --only auth,firestore,functions,storage/);
    assert.match(local.app,/VITE_FIREBASE_PROJECT_ID=["]?demo-orbita-local/);
    assert.match(local.app,/VITE_USE_EMULATORS=["]?true/);
    assert.match(local.app,/npm run dev -- --mode emulator/);
    assert.equal(local.app,developerCommands(terminal,"D:/Area de trabalho/Órbita","dev-orbita-yuri").app);
  }
});

test("review, backend comparison and push guard the assigned branch instead of trusting HEAD",()=>{
  const branch="dev-orbita-yuridev";
  for(const terminal of ["powershell","gitbash","cmd","linux","mac"]){
    const commands=developerCommands(terminal,"D:/Area de trabalho/Órbita",branch);
    for(const name of ["review","changes","push"]) {
      assert.match(commands[name],new RegExp("esperada: "+branch));
      assert.doesNotMatch(commands[name],/git switch|git reset|--force/);
    }
    assert.ok(commands.review.indexOf("esperada: "+branch)<commands.review.indexOf("git --no-pager diff"));
    assert.match(commands.changes,new RegExp("origin/dev\\.\\.\\.refs/heads/"+branch));
    assert.doesNotMatch(commands.changes,/origin\/dev\.\.\.HEAD/);
    assert.match(commands.changes,/git status --short -- functions/);
    assert.match(commands.push,new RegExp("refs/heads/"+branch+":refs/heads/"+branch));
    assert.ok(commands.push.indexOf("'status','--porcelain'")<commands.push.indexOf("git push"));
    assert.ok(commands.syncDev.indexOf("'status','--porcelain'")<commands.syncDev.indexOf("git switch "+branch));
    assert.ok(commands.syncDev.indexOf("esperada: "+branch)<commands.syncDev.indexOf("git merge --no-edit origin/dev"));
  }
});
