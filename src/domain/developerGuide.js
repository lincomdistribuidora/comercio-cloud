export const DEVELOPER_REPO = "https://github.com/lincomdistribuidora/comercio-cloud.git";
export const TERMINALS = [
  { id: "powershell", label: "Windows · PowerShell" },
  { id: "gitbash", label: "Windows · Git Bash" },
  { id: "cmd", label: "Windows · CMD" },
  { id: "linux", label: "Linux · Bash" },
  { id: "mac", label: "macOS · Zsh/Bash" },
];
export function developerBranch(branch) {
  return /^dev-orbita-[a-zA-Z0-9-]{1,39}$/.test(branch || "") ? branch : "";
}
export function quoteShell(value, terminal) {
  if (typeof value !== "string" || !value.trim() || Array.from(value).some(char=>char.charCodeAt(0)<32||char.charCodeAt(0)===127)) throw new Error("Informe um caminho válido.");
  if (terminal === "cmd") {
    if (/["%!]/.test(value)) throw new Error("CMD: use um caminho sem aspas, % ou !; ou selecione PowerShell.");
    return '"' + value + '"';
  }
  if (terminal === "powershell") return "'" + value.replaceAll("'", "''") + "'";
  return "'" + value.replaceAll("'", "'\"'\"'") + "'";
}
function commandContext(terminal, directory) {
  if (!TERMINALS.some(item=>item.id===terminal)) throw new Error("Selecione um terminal válido.");
  let path = directory;
  if (terminal === "gitbash") path = path.replaceAll("\\", "/").replace(/^([A-Za-z]):\//, (_, drive) => "/" + drive.toLowerCase() + "/");
  const quoted = quoteShell(path, terminal);
  const cd = terminal === "powershell" ? "Set-Location -LiteralPath " + quoted : terminal === "cmd" ? "cd /d " + quoted : "cd -- " + quoted;
  const block = (...commands) => terminal === "powershell"
    ? ["& {", "  " + cd + " -ErrorAction Stop", ...commands.flatMap(command=>["  "+command, "  if (-not $?) { throw 'Etapa falhou; revise antes de continuar.' }"]), "}"].join("\n")
    : [cd, ...commands.map(command=>terminal==="cmd"?command:"{ "+command+"; }")].join(" && ");
  const setEnv = (name,value) => terminal === "powershell" ? '$env:'+name+'="'+value+'"' : terminal === "cmd" ? 'set "'+name+'='+value+'"' : 'export '+name+'="'+value+'"';
  return {quoted, cd, block, setEnv};
}
// Kokoro is opt-in: ordinary npm installs, emulators and quality commands never invoke Python.
export function developerKokoroCommands(terminal, directory) {
  const {block} = commandContext(terminal,directory);
  const windows = ["powershell","cmd","gitbash"].includes(terminal);
  const python = windows ? "py -3.12" : "python3.12";
  const venvPython = terminal === "powershell" ? '& ".\\.orbita-local\\kokoro-venv\\Scripts\\python.exe"'
    : terminal === "cmd" ? '".\\.orbita-local\\kokoro-venv\\Scripts\\python.exe"'
      : windows ? "./.orbita-local/kokoro-venv/Scripts/python.exe" : "./.orbita-local/kokoro-venv/bin/python";
  return {
    pythonCheck: block(python+" --version"),
    setup: block(python+" --version", python+" -m venv .orbita-local/kokoro-venv",
      venvPython+" -m pip install --upgrade pip",
      ...(windows ? [venvPython+" -m pip install torch --index-url https://download.pytorch.org/whl/cpu"] : []),
      venvPython+' -m pip install "kokoro==0.9.4"',
      venvPython+" scripts/studio-kokoro-voice.py --prepare"),
    prepare: block(venvPython+" scripts/studio-kokoro-voice.py --prepare"),
    test: block("node --test tests/orbit-studio-kokoro.test.js"),
  };
}
// Optional multimedia tools are installed explicitly, never by npm ci.
export function developerFfmpegCommands(terminal, directory) {
  const {block} = commandContext(terminal,directory);
  const windows = ["powershell","cmd","gitbash"].includes(terminal);
  return {
    install: windows ? "winget install --id Gyan.FFmpeg --exact" : terminal === "mac" ? "brew install ffmpeg" : "sudo apt update && sudo apt install ffmpeg",
    verify: block("ffmpeg -version", "ffprobe -version", "node --input-type=module -e \"import {studioFfmpegAvailable} from './server/studioVideoExport.js'; if(await studioFfmpegAvailable()){console.log('FFmpeg pronto: libx264, AAC e FFprobe')}else{console.error('FFmpeg indisponivel ou sem codificadores');process.exit(1)}\""),
    test: block("node --test tests/orbit-studio-video-export.test.js"),
  };
}
export function developerLocalCommands(terminal, directory) {
  const {block,setEnv} = commandContext(terminal,directory);
  const env = terminal === "powershell" ? [
    "if (!(Test-Path .env.emulator)) { Copy-Item .env.emulator.example .env.emulator -ErrorAction Stop }",
    "if (!(Test-Path functions/.env.demo-orbita-local)) { Copy-Item functions/.env.example functions/.env.demo-orbita-local -ErrorAction Stop }",
  ] : terminal === "cmd" ? [
    "if not exist .env.emulator copy .env.emulator.example .env.emulator",
    "if not exist functions\\.env.demo-orbita-local copy functions\\.env.example functions\\.env.demo-orbita-local",
  ] : [
    "test -f .env.emulator || cp .env.emulator.example .env.emulator",
    "test -f functions/.env.demo-orbita-local || cp functions/.env.example functions/.env.demo-orbita-local",
  ];
  const emulator = block(setEnv("FUNCTIONS_DISCOVERY_TIMEOUT","60"), "firebase emulators:start --project demo-orbita-local --only auth,firestore,functions,storage");
  // Explicitly force the demo project and emulator adapter, even if the user's shell has production variables.
  const demoEnv = {VITE_DATA_ADAPTER:"firebase",VITE_FIREBASE_API_KEY:"demo-api-key",VITE_FIREBASE_AUTH_DOMAIN:"localhost",VITE_FIREBASE_PROJECT_ID:"demo-orbita-local",VITE_FIREBASE_STORAGE_BUCKET:"demo-orbita-local.appspot.com",VITE_FIREBASE_MESSAGING_SENDER_ID:"1234567890",VITE_FIREBASE_APP_ID:"1:1234567890:web:demo-orbita-local",VITE_FUNCTIONS_REGION:"southamerica-east1",VITE_USE_EMULATORS:"true"};
  return {
    localInstall: block("git status --short --branch", "npm ci", "npm ci --prefix functions"),
    env: block(...env),
    emulator,
    app: block(...Object.entries(demoEnv).map(([name,value])=>setEnv(name,value)), "npm run dev -- --mode emulator"),
    versions: block("git branch --show-current", "git rev-parse HEAD", "node --version", "npm --version", "java -version", "git --version", "gh --version", "firebase --version", "node -p \"require('./package.json').version\"", "npm ls eslint vite react", "npm --prefix functions ls firebase-functions firebase-admin"),
    timeout: emulator,
    dependencyDiagnostics: block(terminal === "powershell"
      ? "Get-Process -Name esbuild -ErrorAction SilentlyContinue | Select-Object Id, ProcessName, Path"
      : terminal === "cmd" || terminal === "gitbash"
        ? 'powershell.exe -NoProfile -Command "Get-Process -Name esbuild -ErrorAction SilentlyContinue | Select-Object Id, ProcessName, Path"'
        : "ps -ax -o pid=,command= | grep '[e]sbuild' || true"),
  };
}
export function developerCommands(terminal, directory, branch, mode = "assigned") {
  const validBranch = developerBranch(branch);
  if (!validBranch) throw new Error("Aguarde a atribuição da branch pelo administrador.");
  const {quoted,cd,block} = commandContext(terminal,directory);
  // The same preflight works in PowerShell, CMD, Git Bash, Bash and Zsh.
  // Check all tracked/untracked changes before switching: Git otherwise can carry local edits into another branch.
  const clean = "node -e \"const status=require('node:child_process').execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim(); if(status){console.error('Existem alteracoes locais. Preserve-as antes de trocar de branch ou testar:');console.error(status);process.exit(1)}\"";
  const confirmBranch = "node -e \"const branch=require('node:child_process').execFileSync('git',['branch','--show-current'],{encoding:'utf8'}).trim();if(branch==='" + validBranch + "'){}else{console.error('Branch incorreta: '+branch+'; esperada: " + validBranch + "');process.exit(1)}\"";
  if (mode !== "assigned" && mode !== "simulation") throw new Error("Selecione um modo válido.");
  const simulation = mode === "simulation";
  // A simulated identity never needs a remote ref. Existing local commits are retained.
  const selectLocal = "node -e \"const g=require('node:child_process');const result=g.spawnSync('git',['show-ref','--verify','--quiet','refs/heads/" + validBranch + "']);if(result.status===0){g.execFileSync('git',['switch','--no-guess','" + validBranch + "'],{stdio:'inherit'})}else if(result.status===1){g.execFileSync('git',['switch','--no-track','-c','" + validBranch + "','refs/heads/dev'],{stdio:'inherit'})}else{console.error('Falha ao verificar branch local');process.exit(1)}\"";
  const select = simulation ? [selectLocal] : ["git fetch origin " + validBranch, "git switch " + validBranch, "git pull --ff-only origin " + validBranch];
  const base = simulation ? "refs/heads/dev" : "origin/dev";
  const qualityRun = "npm run quality:share -- " + (simulation ? "--simulation " : "") + "--skip-sonar";
  const verifyQuality = "npm run quality:verify" + (simulation ? " -- --simulation" : "");
  const integrationRun = 'firebase emulators:exec --only firestore --project demo-orbita "' + qualityRun + '"';
  return {
    qualityIntegration: block(confirmBranch, clean, integrationRun, verifyQuality),
    qualityIntegrationWithSonar: block(confirmBranch, clean, simulation ? 'firebase emulators:exec --only firestore --project demo-orbita "npm run quality:share -- --simulation"' : "npm run quality:integration", verifyQuality),
    qualityDiagnostics: block(confirmBranch, "npm run lint", "npm audit", "npm audit --prefix functions"),
    clone: simulation ? null : ["gh auth login", "gh auth setup-git", "git clone --branch " + validBranch + " " + DEVELOPER_REPO + " " + quoted, cd].join("\n"),
    ...developerLocalCommands(terminal,directory),
    update: block("git status --short --branch", clean, ...select, confirmBranch, "npm ci", "npm ci --prefix functions"),
    quality: block("git status --short --branch", clean, ...select, confirmBranch, "git status --short --branch", "git rev-parse HEAD", "npm ci", "npm ci --prefix functions", clean, qualityRun, verifyQuality),
    qualityCurrent: block(confirmBranch, clean, qualityRun, verifyQuality),
    qualityWithSonar: block(confirmBranch, clean, simulation ? "npm run quality:share -- --simulation" : "npm run quality:share", verifyQuality),
    verifyQuality: block(confirmBranch, clean, verifyQuality),
    inventory: simulation ? null : block(confirmBranch, "gcloud --version", "git fetch origin --prune", "npm run functions:inventory"),
    functionLogs: simulation ? null : block(confirmBranch, 'gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=command AND severity>=ERROR" --project=comercio-cloud --freshness=2h --limit=30 --format="table(timestamp,httpRequest.requestMethod,httpRequest.status,textPayload)"'),
    diagnosis: block("git status --short --branch", "git diff --stat", "git diff -- functions/package.json functions/package-lock.json"),
    review: block(confirmBranch, "git status --short --branch", "git --no-pager diff", "git --no-pager diff --cached", "git --no-pager log -5 --oneline refs/heads/" + validBranch),
    syncDev: simulation ? block("git status --short --branch", clean, selectLocal, confirmBranch, "git merge --ff-only refs/heads/dev") : block("git status --short --branch", clean, "git fetch origin " + validBranch, "git fetch origin dev", "git switch " + validBranch, confirmBranch, "git merge --no-edit origin/dev"),
    changes: block(confirmBranch, "git status --short --branch", ...(simulation ? [] : ["git fetch origin dev"]), "git --no-pager diff --stat " + base + "...refs/heads/" + validBranch, "git --no-pager diff --name-only " + base + "...refs/heads/" + validBranch + " -- functions firebase.json firestore.rules firestore.indexes.json storage.rules", "git status --short -- functions firebase.json firestore.rules firestore.indexes.json storage.rules"),
    push: simulation ? null : block(confirmBranch, clean, verifyQuality, "git status --short --branch", "git push origin refs/heads/" + validBranch + ":refs/heads/" + validBranch),
  };
}
export function developerPrompt(branch, request, mode = "assigned") {
  return "Repositório lincomdistribuidora/comercio-cloud. Trabalhe exclusivamente na minha branch " + (developerBranch(branch) || "[branch atribuída]") + (mode === "simulation" ? ". Simulação exclusivamente local, sem branch remota: não busque, envie ou publique referências, não abra PR. " : ". ") + "Não altere dev/main, regras de proteção, secrets ou produção. " + request + " Preserve outros módulos, revise o diff, use Node 22 e execute npm run i18n:check e npm run quality:report -- --skip-sonar (ou sem essa opção se Sonar estiver configurado). Antes de concluir, execute o relatório completo com Firestore Emulator (npm run quality:integration; em simulação, firebase emulators:exec --only firestore --project demo-orbita \"npm run quality:share -- --simulation --skip-sonar\"). Confirme zero erros, zero avisos e zero vulnerabilidades nas duas auditorias. Corrija causas sem suprimir regras ou usar npm audit fix --force; documente testes ignorados e condições de execução. Informe arquivos, testes realmente executados, limitações, Functions afetadas e comandos para testar localmente. Não faça merge ou deploy.";
}
export const QUALITY_STAGES = ["eslint","i18n","audit-root","audit-functions","tests-root","functions-check","tests-functions","build-emulator","build-metrics","sonar"];
export function parseDeveloperQuality(data, branch, mode = "assigned") {
  if (!branch || !data || !Array.isArray(data.results)) throw new Error("Selecione temp/quality-reports/summary.json (não o report.json do Firebase ou o ZIP).");
  if (data.branch !== branch) throw new Error("Branch do relatório: " + String(data.branch || "não identificada").slice(0,100) + ". Branch atribuída: " + branch + ". O arquivo não foi importado: os testes pertencem a outra branch, não à sua contribuição. Copie o comando de validação do modo selecionado para testar na branch atribuída e importar o novo summary.json. Na simulação, não é necessário que exista uma branch remota.");
  if (mode === "simulation" && data.simulation !== true) throw new Error("Relatório não marcado como simulação. Gere novamente com npm run quality:share -- --simulation.");
  if (mode !== "simulation" && data.simulation === true) throw new Error("Relatório de simulação não qualifica contribuição real. Selecione o modo Simulação local ou gere uma nova validação na branch remota atribuída.");
  if (!/^[a-f0-9]{40}$/.test(data.commit || "")) throw new Error("Commit ausente ou inválido. Gere novamente o relatório na pasta Git do projeto.");
  if (typeof data.createdAt !== "string" || !Number.isFinite(new Date(data.createdAt).getTime())) throw new Error("Data do relatório inválida. Gere um novo relatório.");
  const results = QUALITY_STAGES.map(name => {
    const entries = data.results.filter(result => result?.name === name);
    const result = entries.length === 1 ? entries[0] : null;
    return {name, exitCode:Number.isInteger(result?.exitCode)?result.exitCode:null, skipped:result?.skipped===true};
  });
  const lint = {errors:Number.isInteger(data.lint?.errors)?data.lint.errors:null,warnings:Number.isInteger(data.lint?.warnings)?data.lint.warnings:null};
  const confirmed = data.dirty === false && data.changedDuringRun === false;
  const passed = confirmed && lint.errors===0 && lint.warnings===0 && results.every(result=>result.exitCode===0&&!result.skipped || result.name==="sonar"&&result.skipped);
  return {simulation:data.simulation===true,version:String(data.version||"").slice(0,40),branch,commit:data.commit,createdAt:data.createdAt,results,lint,confirmed,passed,dirty:data.dirty===true||data.changedDuringRun===true};
}
/** A evidência importada não substitui o CI; a verificação local vincula o relatório ao checkout atual. */
export function verifyDeveloperQuality(data, identity, mode = "assigned") {
  if (!identity.branch || identity.dirty) throw new Error("A branch atual deve estar identificada e sem alterações locais.");
  const report = parseDeveloperQuality(data, identity.branch, mode);
  if (report.commit !== identity.commit || report.version !== identity.version) throw new Error("Relatório de outro commit ou versão. Gere um novo quality:share.");
  if (!report.passed) throw new Error("Relatório sem aprovação de todas as etapas obrigatórias. Corrija falhas e gere novamente.");
  return report;
}
export function qualityPrompt(branch, mode = "assigned") {
  return developerPrompt(branch,"Analise o ZIP da execução atual de qualidade que vou anexar. Identifique versão, branch, commit, data, mudanças locais, ESLint, vulnerabilidades, testes (inclusive ignorados), build e Sonar. Diferencie sucesso, falha e ausência de evidência. Se houver falhas, proponha correções e comandos de reteste. " + (mode === "simulation" ? "Informe apenas se os testes locais foram satisfatórios; não autorize PR ou publicação." : "Informe se posso abrir PR para dev, não main; se houver Functions alteradas, informe as candidatas ao administrador, sem publicar.") + " Não presuma versões em produção.", mode);
}
export const formatDeveloperDate = value => {
  if (!value || !Number.isFinite(new Date(value).getTime())) return "—";
  const date = new Date(value);
  return new Intl.DateTimeFormat("pt-BR", { timeZone:"America/Sao_Paulo", day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23" }).format(date).replace(",", "");
};
