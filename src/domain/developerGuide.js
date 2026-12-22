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
export function developerCommands(terminal, directory, branch) {
  const validBranch = developerBranch(branch);
  if (!validBranch) throw new Error("Aguarde a atribuição da branch pelo administrador.");
  let path = directory;
  if (terminal === "gitbash") path = path.replaceAll("\\", "/").replace(/^([A-Za-z]):\//, (_, drive) => "/" + drive.toLowerCase() + "/");
  const quoted = quoteShell(path, terminal);
  const cd = terminal === "powershell" ? "Set-Location -LiteralPath " + quoted : terminal === "cmd" ? "cd /d " + quoted : "cd -- " + quoted;
  const block = (...commands) => terminal === "powershell"
    ? ["& {", "  " + cd + " -ErrorAction Stop", ...commands.flatMap(command=>["  "+command, "  if (-not $?) { throw 'Etapa falhou; revise antes de continuar.' }"]), "}"].join("\n")
    : [cd, ...commands.map(command=>terminal==="cmd"?command:"{ "+command+"; }")].join(" && ");
  const env = terminal === "powershell" ? [
    "if (!(Test-Path .env.emulator)) { Copy-Item .env.emulator.example .env.emulator }",
    "if (!(Test-Path functions/.env.demo-orbita-local)) { Copy-Item functions/.env.example functions/.env.demo-orbita-local }",
  ] : terminal === "cmd" ? [
    "if not exist .env.emulator copy .env.emulator.example .env.emulator",
    "if not exist functions\\.env.demo-orbita-local copy functions\\.env.example functions\\.env.demo-orbita-local",
  ] : [
    "test -f .env.emulator || cp .env.emulator.example .env.emulator",
    "test -f functions/.env.demo-orbita-local || cp functions/.env.example functions/.env.demo-orbita-local",
  ];
  return {
    clone: ["gh auth login", "gh auth setup-git", "git clone --branch " + validBranch + " " + DEVELOPER_REPO + " " + quoted, cd].join("\n"),
    update: block("git status --short --branch", "git switch " + validBranch, "git pull --ff-only origin " + validBranch, "npm ci", "npm ci --prefix functions"),
    env: block(...env),
    emulator: block("firebase emulators:start --project demo-orbita-local --only auth,firestore,functions,storage"),
    app: block("npm run dev -- --mode emulator"),
    versions: block("git branch --show-current", "git log -1 --format=%h-%cI", "node --version", "npm --version", "java -version", "git --version", "gh --version", "firebase --version", "node -p \"require('./package.json').version\"", "npm ls eslint vite react", "npm --prefix functions ls firebase-functions firebase-admin"),
    quality: block("npm run i18n:check", "npm run quality:report"),
    changes: block("git fetch origin dev", "git diff --stat origin/dev...HEAD", "git diff --name-only origin/dev...HEAD -- functions firebase.json firestore.rules firestore.indexes.json storage.rules"),
    push: block("git branch --show-current", "git status --short", "git push origin " + validBranch + ":refs/heads/" + validBranch),
    timeout: block(terminal === "powershell" ? '$env:FUNCTIONS_DISCOVERY_TIMEOUT="60"' : terminal === "cmd" ? "set FUNCTIONS_DISCOVERY_TIMEOUT=60" : "export FUNCTIONS_DISCOVERY_TIMEOUT=60", "firebase emulators:start --project demo-orbita-local --only auth,firestore,functions,storage"),
  };
}
export function developerPrompt(branch, request) {
  return "Repositório lincomdistribuidora/comercio-cloud. Trabalhe exclusivamente na minha branch " + (developerBranch(branch) || "[branch atribuída]") + ". Não altere dev/main, regras de proteção, secrets ou produção. " + request + " Preserve outros módulos, revise o diff, use Node 22 e execute npm run i18n:check e npm run quality:report. Corrija erros, avisos e vulnerabilidades sem suprimir regras ou usar npm audit fix --force. Informe arquivos, testes realmente executados, limitações, Functions afetadas e comandos para testar localmente. Não faça merge ou deploy.";
}
export const formatDeveloperDate = value => {
  if (!value || !Number.isFinite(new Date(value).getTime())) return "—";
  const date = new Date(value);
  return new Intl.DateTimeFormat("pt-BR", { timeZone:"America/Sao_Paulo", day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23" }).format(date).replace(",", "");
};
