import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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

test("simulation commands isolate the local branch and never offer remote publication",()=>{
  const branch="dev-orbita-yuridev";
  for(const terminal of ["powershell","gitbash","cmd","linux","mac"]){
    const commands=developerCommands(terminal,"D:/Area de trabalho/Órbita",branch,"simulation");
    assert.equal(commands.clone,null);
    assert.equal(commands.push,null);
    for(const command of Object.values(commands).filter(Boolean)) assert.doesNotMatch(command,/git (fetch|pull|push|clone)|firebase deploy/);
    assert.match(commands.quality,/'switch','--no-track','-c','dev-orbita-yuridev','refs\/heads\/dev'/);
    assert.match(commands.quality,/npm run quality:share -- --simulation/);
    assert.match(commands.syncDev,/git merge --ff-only refs\/heads\/dev/);
    assert.match(commands.changes,/refs\/heads\/dev\.\.\.refs\/heads\/dev-orbita-yuridev/);
    assert.match(commands.dependencyDiagnostics,/esbuild|\[e\]sbuild/);
    assert.doesNotMatch(commands.dependencyDiagnostics,/taskkill|Stop-Process|kill -/);
  }
});

test("simulated quality reports cannot be imported as real contributions",async()=>{
  const {parseDeveloperQuality,QUALITY_STAGES,qualityPrompt}=await import("../src/domain/developerGuide.js");
  const branch="dev-orbita-yuridev";
  const report={branch,commit:"a".repeat(40),version:"0.73.4",createdAt:"2026-12-22T15:00:00Z",dirty:false,changedDuringRun:false,simulation:true,lint:{errors:0,warnings:0},results:QUALITY_STAGES.map(name=>({name,exitCode:0}))};
  assert.equal(parseDeveloperQuality(report,branch,"simulation").passed,true);
  assert.throws(()=>parseDeveloperQuality(report,branch),/simulação não qualifica/);
  assert.throws(()=>parseDeveloperQuality({...report,simulation:false},branch,"simulation"),/não marcado/);
  assert.throws(()=>parseDeveloperQuality({...report,branch:"dev"},branch,"simulation"),/Branch do relatório/);
  assert.match(qualityPrompt(branch,"simulation"),/não autorize PR/);
});

test("generated Bash simulation creates a local branch without remote and preserves dirty work", {skip:spawnSync("bash",["--version"],{encoding:"utf8"}).status!==0},()=>{
  const directory=mkdtempSync(join(tmpdir(),"orbita simulation "));
  const git=(...args)=>execFileSync("git",args,{cwd:directory,encoding:"utf8"}).trim();
  try {
    git("init","-b","dev");
    git("config","user.email","test@example.invalid");
    git("config","user.name","Test");
    git("commit","--allow-empty","-m","base");
    const base=git("rev-parse","HEAD");
    assert.equal(git("status","--porcelain"),"","Simulation fixture must start clean");
    // Resolve the native directory through Bash itself, without assuming a
    // particular drive mount or requiring cygpath on PATH.
    const location=spawnSync("bash",["--noprofile","--norc","-c","pwd -P"],{cwd:directory,encoding:"utf8"});
    assert.equal(location.status,0,location.stderr);
    const shellDirectory=location.stdout.trim();
    assert.ok(shellDirectory);
    const command=developerCommands(process.platform==="win32"?"gitbash":"linux",shellDirectory,"dev-orbita-yuridev","simulation").quality;
    // A shell function is independent of Windows executable suffixes and
    // MSYS PATH conversion. Only the expected npm commands are simulated.
    const npmStub='npm() { case "$*" in "ci"|"ci --prefix functions"|"run quality:share -- --simulation --skip-sonar"|"run quality:verify -- --simulation") return 0 ;; *) printf "Unexpected npm invocation: %s\\n" "$*" >&2; return 97 ;; esac; }; ';
    // Pass script via stdin to preserve shell variables and nested quoting on Windows.
    const run=()=>spawnSync("bash",["--noprofile","--norc","-s"],{input:npmStub+"( "+command+" )\n",encoding:"utf8"});
    const first=run();
    assert.equal(first.status,0,first.stderr);
    assert.equal(git("branch","--show-current"),"dev-orbita-yuridev");
    assert.equal(git("rev-parse","HEAD"),base);
    assert.equal(git("remote"),"");
    const repeated=run();
    assert.equal(repeated.status,0,repeated.stderr);
    git("switch","dev");
    writeFileSync(join(directory,"pending.txt"),"preserve me");
    const dirty=run();
    assert.equal(dirty.status,1,dirty.stderr);
    assert.match(dirty.stderr,/Existem alteracoes locais/);
    assert.equal(git("branch","--show-current"),"dev");
    assert.match(git("status","--short"),/pending.txt/);
  } catch(error) {
    try {rmSync(directory,{recursive:true,force:true,maxRetries:3,retryDelay:200});}
    catch(cleanupError){throw new AggregateError([error,cleanupError],`Simulation failed: ${error.message}; cleanup failed: ${cleanupError.message}`,{cause:cleanupError});}
    throw error;
  }
  rmSync(directory,{recursive:true,force:true,maxRetries:3,retryDelay:200});
});

test("Kokoro setup is explicit, isolated and tailored to each supported shell", async()=>{
  const {developerKokoroCommands,developerLocalCommands}=await import("../src/domain/developerGuide.js");
  for(const terminal of ["powershell","cmd","gitbash","linux","mac"]){
    const windows=["powershell","cmd","gitbash"].includes(terminal);
    const directory=windows?"D:/Area de trabalho/Órbita":"/home/user/Área de trabalho";
    const commands=developerKokoroCommands(terminal,directory);
    assert.match(commands.setup,windows?/py -3\.12 -m venv/:/python3\.12 -m venv/);
    assert.match(commands.setup,/\.orbita-local\/kokoro-venv/);
    assert.match(commands.setup,/-m pip install "kokoro==0\.9\.4"/);
    assert.match(commands.setup,/studio-kokoro-voice\.py --prepare/);
    assert.match(commands.setup,terminal==="powershell"?/if \(-not \$\?\) \{ throw/:/&&/);
    assert.match(commands.setup,windows?/Scripts[\\/]python\.exe/:/bin\/python/);
    assert.match(commands.prepare,/studio-kokoro-voice\.py --prepare/);
    assert.doesNotMatch(commands.prepare,/pip install/);
    assert.match(commands.test,/node --test tests\/orbit-studio-kokoro\.test\.js/);
    for(const command of Object.values(commands)) assert.doesNotMatch(command,/git (switch|fetch|push|pull)|firebase deploy|--force/);
    for(const command of Object.values(developerLocalCommands(terminal,directory))) assert.doesNotMatch(command,/kokoro|pip install|python3?\.12/);
  }
});

test("FFmpeg instructions remain opt-in and adapt to the five supported terminals",async()=>{
  const {developerFfmpegCommands,developerLocalCommands}=await import("../src/domain/developerGuide.js");
  for(const terminal of ["powershell","cmd","gitbash","linux","mac"]){
    const windows=["powershell","cmd","gitbash"].includes(terminal);
    const directory=windows?"D:/Area de trabalho/Órbita":"/home/user/Área de trabalho";
    const cmds=developerFfmpegCommands(terminal,directory);
    assert.match(cmds.install,windows?/winget install --id Gyan.FFmpeg --exact/:terminal==="mac"?/brew install ffmpeg/:/apt install ffmpeg/);
    assert.match(cmds.verify,/ffmpeg -version/);
    assert.match(cmds.verify,/ffprobe -version/);
    assert.match(cmds.verify,/studioFfmpegAvailable/);
    assert.match(cmds.verify,terminal==="powershell"?/if \(-not \$\?\) \{ throw/:/&&/);
    assert.match(cmds.test,/node --test tests\/orbit-studio-video-export\.test\.js/);
    for(const cmd of Object.values(cmds)) assert.doesNotMatch(cmd,/git (switch|fetch|pull|push)|firebase deploy/);
    for(const cmd of Object.values(developerLocalCommands(terminal,directory))) assert.doesNotMatch(cmd,/ffmpeg|ffprobe/);
  }
});

test("pre-PR commands verify same-commit quality and permit read-only inventory only in real mode", async()=>{
  const { verifyDeveloperQuality, QUALITY_STAGES } = await import("../src/domain/developerGuide.js");
  const branch = "dev-orbita-yuri";
  const identity = { branch, version:"0.73.16", commit:"a".repeat(40), dirty:false };
  const report = { ...identity, createdAt:"2026-12-24T17:00:00Z", changedDuringRun:false, lint:{errors:0,warnings:0}, results:QUALITY_STAGES.map(name=>({name,exitCode:name==="sonar"?null:0,skipped:name==="sonar"})) };
  assert.equal(verifyDeveloperQuality(report,identity).passed,true);
  assert.throws(()=>verifyDeveloperQuality(report,{...identity,commit:"b".repeat(40)}),/outro commit/);
  assert.throws(()=>verifyDeveloperQuality(report,{...identity,dirty:true}),/sem alterações/);
  assert.throws(()=>verifyDeveloperQuality({...report,results:report.results.map(row=>row.name==="audit-root"?{...row,exitCode:1}:row)},identity),/sem aprovação/);
  assert.throws(()=>verifyDeveloperQuality({...report,simulation:true},identity),/simulação não qualifica/);
  for (const terminal of ["powershell","cmd","gitbash","linux","mac"]) {
    const real = developerCommands(terminal,"D:/Area de trabalho/Órbita",branch);
    assert.match(real.quality,/--skip-sonar/);
    assert.match(real.qualityCurrent,/quality:verify/);
    assert.doesNotMatch(real.qualityCurrent,/git (switch|pull|fetch)/);
    assert.ok(real.push.indexOf("quality:verify")<real.push.indexOf("git push"));
    assert.match(real.inventory,/git fetch origin --prune/);
    assert.match(real.inventory,/npm run functions:inventory/);
    assert.match(real.functionLogs,/gcloud logging read/);
    assert.doesNotMatch(real.inventory+" "+real.functionLogs,/--deploy|firebase deploy|gcloud .*(delete|update|set-iam-policy)/);
    const simulated=developerCommands(terminal,"D:/Area de trabalho/Órbita",branch,"simulation");
    assert.equal(simulated.inventory,null);
    assert.equal(simulated.functionLogs,null);
    assert.match(simulated.quality,/--simulation --skip-sonar/);
    assert.match(simulated.verifyQuality,/quality:verify -- --simulation/);
  }
});

test("full integration is explicitly emulated, guards assigned branch and preserves the simulation flag", () => {
  for (const terminal of ["powershell","gitbash","cmd","linux","mac"]) {
    for (const mode of ["assigned","simulation"]) {
      const commands = developerCommands(terminal, "/tmp/orbita", "dev-orbita-yuri", mode);
      assert.match(commands.qualityIntegration, /firebase emulators:exec --only firestore --project demo-orbita "npm run quality:share -- (?:--simulation )?--skip-sonar"/);
      assert.ok(commands.qualityIntegration.indexOf("'branch','--show-current'") < commands.qualityIntegration.indexOf("firebase emulators:exec"));
      assert.ok(commands.qualityIntegration.indexOf("'status','--porcelain'") < commands.qualityIntegration.indexOf("firebase emulators:exec"));
      assert.match(commands.qualityIntegration, /npm run quality:verify/);
      assert.doesNotMatch(commands.qualityIntegration, /firebase deploy|git push|--force|--project comercio-cloud/);
      assert.match(commands.qualityDiagnostics, /npm audit --prefix functions/);
      if (mode === "simulation") {
        assert.match(commands.qualityIntegration, /--simulation --skip-sonar/);
        assert.match(commands.qualityIntegrationWithSonar, /--simulation/);
      }
    }
  }
});
