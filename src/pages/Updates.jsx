import { useEffect, useMemo, useState } from "react";
import packageInfo from "../../package.json";
import { ArrowLeft, ArrowUpRight, Clock3, Github, LoaderCircle, RefreshCw } from "lucide-react";

const REPOSITORY = "lincomdistribuidora/comercio-cloud";
const API_URL = `https://api.github.com/repos/${REPOSITORY}/commits`;
const RELEASES_URL = `https://github.com/${REPOSITORY}/releases`;
const PAGE_SIZE = 100;
const TIME_ZONE = "America/Sao_Paulo";
const CACHE_KEY = "orbita:github-commits:main:first-page";
const CACHE_TTL = 10 * 60 * 1000;

const CATEGORY_RULES = [
  ["Site público", /home|public|site|landing|homepage/],
  ["Sócios", /partner|parceir|s[oó]cio|sponsor/],
  ["Planos e orçamento", /plan|quote|pricing|or[cç]amento|assinatura/],
  ["Acesso e contas", /auth|login|cadastro|signup|account|usu[aá]rio/],
  ["Administração", /admin|platform|plataforma/],
  ["Notificações", /notif|push|alerta/],
  ["Suporte", /support|ticket|suporte|chamado/],
  ["Instalação", /pwa|install|instala[cç][aã]o|aplicativo/],
  ["Catálogo e módulos", /catalog|module|m[oó]dulo|segmento/],
  ["Pagamentos", /billing|payment|cobran[cç]a|pagamento|pix/],
  ["Vendas e estoque", /sale|sales|stock|inventory|venda|estoque|produto/],
  ["Empresas", /tenant|business|empresa|estabelecimento/],
];

function partsInBrazil(dateValue) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date(dateValue));
  return Object.fromEntries(parts.filter(part => part.type !== "literal").map(part => [part.type, part.value]));
}

function commitDate(commit) {
  return commit.commit?.committer?.date || commit.commit?.author?.date || new Date().toISOString();
}

function dateLabel(value, options) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, ...options }).format(new Date(value));
}

function displayMessage(commit) {
  const lines = String(commit.commit?.message || "Atualização sem descrição").split("\n");
  let title = lines.shift()?.trim() || "Atualização sem título";
  if (/^Merge pull request #\d+/i.test(title)) {
    const index = lines.findIndex(line => line.trim());
    if (index >= 0) title = lines.splice(index, 1)[0].trim();
  }
  while (lines.length && !lines[0].trim()) lines.shift();
  return { title, description: lines.join("\n").trim() };
}

function categoriesFor(commit) {
  const text = `${commit.commit?.message || ""} ${commit.commit?.author?.name || ""}`.toLowerCase();
  const matches = CATEGORY_RULES.filter(([, pattern]) => pattern.test(text)).map(([label]) => label);
  return [...new Set(matches)].slice(0, 3);
}

function statusFor(commit) {
  const message = String(commit.commit?.message || "").toLowerCase();
  if (/\b(em andamento|em desenvolvimento|in progress)\b/.test(message)) return "Em andamento";
  if (/\b(planejad[oa]|pendente|a fazer|to do|todo|roadmap)\b/.test(message)) return "Planejado";
  if (/^(feat|fix|perf|refactor)(\(|:)/i.test(message)) return "Implementado";
  return "Atualização";
}

function readCachedFirstPage() {
  try {
    const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
    if (cached && Date.now() - cached.savedAt < CACHE_TTL && Array.isArray(cached.commits)) return cached.commits;
  } catch { /* cache indisponível */ }
  return null;
}

function storeCachedFirstPage(commits) {
  try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), commits })); }
  catch { /* a página continua usando os dados recebidos */ }
}

export function Updates() {
  const [commits, setCommits] = useState([]);
  const [nextPage, setNextPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadPage(page) {
    setLoading(true);
    setError("");
    try {
      if (page === 1) {
        const cached = readCachedFirstPage();
        if (cached) {
          setCommits(cached);
          setNextPage(2);
          setHasMore(cached.length === PAGE_SIZE);
          setLoading(false);
          return;
        }
      }
      const response = await fetch(`${API_URL}?sha=main&per_page=${PAGE_SIZE}&page=${page}`, {
        headers: { Accept: "application/vnd.github+json" },
      });
      if (!response.ok) {
        if (response.status === 403 || response.status === 429) throw new Error("O GitHub limitou temporariamente as consultas públicas. Tente novamente em alguns minutos.");
        throw new Error("Não foi possível carregar o histórico do GitHub agora.");
      }
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("O GitHub retornou um formato inesperado para o histórico.");
      if (page === 1) {
        setCommits(data);
        storeCachedFirstPage(data);
      } else {
        setCommits(current => {
          const known = new Set(current.map(item => item.sha));
          return [...current, ...data.filter(item => !known.has(item.sha))];
        });
      }
      setNextPage(page + 1);
      setHasMore(data.length === PAGE_SIZE);
    } catch (cause) {
      setError(cause.message || "Falha ao consultar o GitHub.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadPage(1); }, []);

  const months = useMemo(() => {
    const groups = new Map();
    const ordered = [...commits].sort((a, b) => new Date(commitDate(b)) - new Date(commitDate(a)));
    for (const commit of ordered) {
      const date = commitDate(commit);
      const parts = partsInBrazil(date);
      const key = `${parts.year}-${parts.month}`;
      if (!groups.has(key)) groups.set(key, { key, label: dateLabel(date, { month: "long", year: "numeric" }), days: new Map() });
      const month = groups.get(key);
      const dayKey = `${parts.year}-${parts.month}-${parts.day}`;
      if (!month.days.has(dayKey)) month.days.set(dayKey, { key: dayKey, label: dateLabel(date, { weekday: "long", day: "numeric" }), commits: [] });
      month.days.get(dayKey).commits.push(commit);
    }
    return [...groups.values()].map(month => ({ ...month, days: [...month.days.values()] }));
  }, [commits]);

  const latestCommit = commits[0];

  return <div className="min-h-screen bg-[#081321] text-slate-100">
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#081321]/95 shadow-lg shadow-black/10 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <a href="/#/home" className="flex items-center gap-3 text-lg font-bold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-cyan-300 to-blue-600 text-slate-950">◉</span><span>Órbita <span className="text-cyan-300">Comércio Cloud</span></span></a>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <a href="/#/home" className="rounded-lg border border-white/15 px-3 py-2 hover:bg-white/5">Página inicial</a>
          <a href="/#/login" className="rounded-lg bg-cyan-300 px-4 py-2 font-bold text-slate-950 hover:bg-cyan-200">Entrar como cliente</a>
        </div>
      </nav>
    </header>
    <main className="mx-auto max-w-5xl space-y-7 px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <a href="/#/home" className="inline-flex items-center gap-2 text-sm text-cyan-200 hover:text-white"><ArrowLeft size={16}/> Voltar à Órbita</a>
          <p className="mt-6 text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Histórico público do projeto</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Atualizações da Órbita</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-300">Acompanhe as entregas registradas no histórico da branch principal, da mais recente às anteriores.</p>
        </div>
        <a href={RELEASES_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold text-slate-100 hover:border-cyan-300/40 hover:bg-white/5"><Github size={17}/> Releases no GitHub <ArrowUpRight size={15}/></a>
      </div>

      <section className="rounded-3xl border border-cyan-300/25 bg-gradient-to-br from-[#10253a] to-[#101b2b] p-5 shadow-xl shadow-cyan-950/20 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-200"><span className="h-2 w-2 rounded-full bg-emerald-300"/> latest · atual</span>
            <h2 className="mt-4 text-2xl font-bold">Versão {packageInfo.version}</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">Esta é a versão identificada pelo site. Os detalhes abaixo vêm dos títulos e descrições dos commits publicados em <code className="rounded bg-black/20 px-1.5 py-0.5">main</code>.</p>
          </div>
          {latestCommit && <a href={latestCommit.html_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-200 hover:text-white">Commit mais recente <ArrowUpRight size={15}/></a>}
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-black/10 p-3"><p className="text-xs text-slate-400">Commits carregados</p><p className="mt-1 text-lg font-semibold">{commits.length}</p></div>
          <div className="rounded-xl border border-white/10 bg-black/10 p-3"><p className="text-xs text-slate-400">Última alteração</p><p className="mt-1 text-sm font-semibold">{latestCommit ? dateLabel(commitDate(latestCommit), { dateStyle: "medium", timeStyle: "medium" }) : "—"}</p></div>
          <div className="rounded-xl border border-white/10 bg-black/10 p-3"><p className="text-xs text-slate-400">Origem</p><a className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-cyan-200 hover:underline" href={`https://github.com/${REPOSITORY}/commits/main/`} target="_blank" rel="noreferrer">{REPOSITORY} <ArrowUpRight size={13}/></a></div>
        </div>
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="text-xl font-bold">Entregas por data</h2><p className="mt-1 text-sm text-slate-400">O mês mais recente começa aberto. Os dias ficam recolhidos; abra um dia para ler os títulos, descrições e segmentos identificados.</p></div>
          <button type="button" onClick={() => void loadPage(1)} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/5 disabled:opacity-50"><RefreshCw size={15}/> Atualizar</button>
        </div>

        {error && <div role="alert" className="mb-4 rounded-xl border border-red-300/20 bg-red-950/30 p-4 text-sm text-red-200"><p>{error}</p><button type="button" className="mt-2 underline" onClick={() => void loadPage(1)}>Tentar novamente</button></div>}
        {loading && !commits.length && <p role="status" className="flex items-center gap-2 rounded-xl border border-white/10 p-5 text-sm text-slate-300"><LoaderCircle className="animate-spin" size={17}/> Consultando o histórico público do GitHub…</p>}
        {!loading && !error && !commits.length && <p className="rounded-xl border border-dashed border-white/15 p-6 text-sm text-slate-400">Nenhum commit encontrado na branch principal.</p>}

        <div className="space-y-3">
          {months.map((month, monthIndex) => <details key={month.key} open={monthIndex === 0} className="overflow-hidden rounded-2xl border border-white/10 bg-[#101e2e]">
            <summary className="cursor-pointer list-none px-5 py-4 font-semibold capitalize marker:hidden"><span className="mr-3 text-cyan-300">▸</span>{month.label}<span className="ml-3 text-xs font-normal text-slate-400">{month.days.reduce((sum, day) => sum + day.commits.length, 0)} commit(s)</span></summary>
            <div className="space-y-2 border-t border-white/10 p-3 sm:p-4">
              {month.days.map(day => <details key={day.key} className="rounded-xl border border-white/10 bg-[#0b1725]">
                <summary className="cursor-pointer px-4 py-3 text-sm font-semibold capitalize">{day.label}<span className="ml-3 text-xs font-normal text-slate-400">{day.commits.length} commit(s)</span></summary>
                <ol className="space-y-3 border-t border-white/10 p-3 sm:p-4">
                  {day.commits.map(commit => {
                    const { title, description } = displayMessage(commit);
                    const categories = categoriesFor(commit);
                    return <li key={commit.sha} className="rounded-xl border border-white/10 bg-[#122235] p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold leading-6">{title}</h3>
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusFor(commit) === "Planejado" ? "bg-amber-300/10 text-amber-200" : statusFor(commit) === "Em andamento" ? "bg-blue-300/10 text-blue-200" : "bg-emerald-300/10 text-emerald-200"}`}>{statusFor(commit)}</span>
                          </div>
                          {categories.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{categories.map(category => <span key={category} className="rounded-full border border-cyan-300/20 bg-cyan-300/5 px-2 py-0.5 text-[11px] font-medium text-cyan-100">{category}</span>)}</div>}
                          {description && <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">{description}</p>}
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-slate-300"><Clock3 size={13}/>{dateLabel(commitDate(commit), { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })}</p>
                          <a className="mt-2 block text-xs text-cyan-200 hover:underline" href={commit.html_url} target="_blank" rel="noreferrer">Ver commit <ArrowUpRight className="inline" size={12}/></a>
                        </div>
                      </div>
                    </li>;
                  })}
                </ol>
              </details>)}
            </div>
          </details>)}
        </div>

        {hasMore && <div className="mt-5 text-center"><button type="button" onClick={() => void loadPage(nextPage)} disabled={loading} className="rounded-xl border border-cyan-300/30 px-5 py-3 text-sm font-semibold text-cyan-100 hover:bg-cyan-300/10 disabled:opacity-50">{loading ? "Carregando…" : "Carregar atualizações anteriores"}</button></div>}
        {loading && commits.length > 0 && <p role="status" className="mt-3 text-center text-xs text-slate-400">Buscando mais commits…</p>}
      </section>

      <aside className="rounded-xl border border-white/10 bg-white/[.03] p-4 text-xs leading-5 text-slate-400">O histórico acompanha os commits disponíveis na branch principal. Entradas com termos como “planejado” ou “em andamento” são marcadas a partir do texto registrado; outras pendências só podem ser identificadas se estiverem descritas nos commits. Consulte as Releases do GitHub para notas formais de versões publicadas.</aside>
    </main>
  </div>;
}
