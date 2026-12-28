import { useCallback, useEffect, useMemo, useState } from "react";
import packageInfo from "../../package.json";
import { httpsCallable } from "firebase/functions";
import { onAuthStateChanged } from "firebase/auth";
import { firebase } from "../infrastructure/firebase";
import { ArrowLeft, ArrowUpRight, Clock3, Github, LoaderCircle, Users, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";

const REPOSITORY = "lincomdistribuidora/comercio-cloud";
const RELEASES_URL = `https://github.com/${REPOSITORY}/releases`;
const TIME_ZONE = "America/Sao_Paulo";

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

function dateLabel(value, options) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, ...options }).format(new Date(value));
}

function categoriesFor(record, kind) {
  const text = (kind === "pullRequests"
    ? (record.title || "") + " " + (record.description || "")
    : record.commit?.message || "").toLowerCase();
  return CATEGORY_RULES.filter(([, pattern]) => pattern.test(text)).map(([label]) => label).slice(0, 3);
}

function recordDate(record, kind) {
  return kind === "pullRequests" ? record.mergedAt : record.commit?.committer?.date || record.commit?.author?.date;
}
function recordTitle(record, kind) {
  if (kind === "pullRequests") return record.title || "Entrega sem título";
  const lines = String(record.commit?.message || "Atualização sem descrição").split("\\n");
  let title = lines.shift()?.trim() || "Atualização sem título";
  if (/^Merge pull request #\\d+/i.test(title)) {
    const index = lines.findIndex(line => line.trim());
    if (index >= 0) title = lines.splice(index, 1)[0].trim();
  }
  return title;
}
function recordDescription(record, kind) {
  if (kind === "pullRequests") return record.description || "";
  const lines = String(record.commit?.message || "").split("\\n");
  lines.shift();
  while (lines.length && !lines[0].trim()) lines.shift();
  return lines.join("\\n").trim();
}
function recordId(record, kind) { return kind === "pullRequests" ? record.number : record.sha; }

function statusFor(commit) {
  const message = String(commit.commit?.message || "").toLowerCase();
  if (/\b(em andamento|em desenvolvimento|in progress)\b/.test(message)) return "Em andamento";
  if (/\b(planejad[oa]|pendente|a fazer|to do|todo|roadmap)\b/.test(message)) return "Planejado";
  if (/^(feat|fix|perf|refactor)(\(|:)/i.test(message)) return "Implementado";
  return "Atualização";
}

export function Updates() {
  const { t } = useTranslation();
  const [view, setView] = useState("all");
  const [commits, setCommits] = useState([]);
  const [pullRequests, setPullRequests] = useState([]);
  const [nextPage, setNextPage] = useState({ commits: 1, pullRequests: 1 });
  const [hasMore, setHasMore] = useState({ commits: true, pullRequests: true });
  const [loading, setLoading] = useState({ commits: true, pullRequests: true });
  const [errors, setErrors] = useState({ commits: "", pullRequests: "" });
  const [developers, setDevelopers] = useState([]);
  const [developerError, setDeveloperError] = useState("");
  const [privateDetails, setPrivateDetails] = useState({});
  const [detailLoading, setDetailLoading] = useState("");
  const [hasAuthenticatedUser, setHasAuthenticatedUser] = useState(Boolean(firebase.auth?.currentUser));

  const loadPage = useCallback(async (page, kind) => {
    setLoading(current => ({ ...current, [kind]: true }));
    setErrors(current => ({ ...current, [kind]: "" }));
    try {
      const response = await httpsCallable(firebase.functions, "updatesHistory")({ page, kind });
      const data = response.data;
      const records = kind === "pullRequests" ? data?.pullRequests : data?.commits;
      if (kind === "pullRequests" && !Array.isArray(records) && Array.isArray(data?.commits)) {
        setCommits(data.commits);
        setHasMore(current => ({ ...current, commits: data.hasMore === true }));
        setNextPage(current => ({ ...current, commits: page + 1 }));
        setErrors(current => ({ ...current, pullRequests: "A função do Firebase ainda não foi atualizada para listar PRs. Os commits foram abertos; publique updatesHistory para habilitar as entregas." }));
        setView("commits");
        return;
      }
      if (!Array.isArray(records)) throw new Error("O servidor retornou um formato inesperado para o histórico.");
      const setter = kind === "pullRequests" ? setPullRequests : setCommits;
      setter(current => page === 1 ? records : [...current, ...records.filter(item => !current.some(existing => recordId(existing, kind) === recordId(item, kind)))]);
      setNextPage(current => ({ ...current, [kind]: page + 1 }));
      setHasMore(current => ({ ...current, [kind]: data.hasMore === true }));
    } catch (cause) {
      setErrors(current => ({ ...current, [kind]: cause.message || "Falha ao consultar o GitHub." }));
    } finally {
      setLoading(current => ({ ...current, [kind]: false }));
    }
  }, []);
  async function loadPrivateCommit(sha) {
    setDetailLoading(sha);
    setDeveloperError("");
    try {
      const { data } = await httpsCallable(firebase.functions, "updatesHistory")({ kind: "commitDetail", sha });
      setPrivateDetails(current => ({ ...current, [sha]: data }));
    } catch (cause) {
      setDeveloperError(cause.message || "Os detalhes privados só podem ser consultados por um desenvolvedor Órbita ativo.");
    } finally { setDetailLoading(""); }
  }
  useEffect(() => {
    const unsubscribe = firebase.auth ? onAuthStateChanged(firebase.auth, user => setHasAuthenticatedUser(Boolean(user))) : () => {};
    void loadPage(1, "pullRequests");
    void loadPage(1, "commits");
    httpsCallable(firebase.functions, "developerContributions")({ action: "directory" })
      .then(({ data }) => setDevelopers(Array.isArray(data?.developers) ? data.developers : []))
      .catch(() => setDevelopers([]));
    return unsubscribe;
  }, [loadPage]);

  const records = useMemo(() => view === "all"
    ? [...pullRequests.map(record => ({ record, kind: "pullRequests" })), ...commits.map(record => ({ record, kind: "commits" }))]
    : (view === "pullRequests" ? pullRequests : commits).map(record => ({ record, kind: view })), [view, pullRequests, commits]);
  const busy = view === "all" ? loading.pullRequests || loading.commits : loading[view];
  const error = view === "all" ? errors.pullRequests || errors.commits : errors[view];
  const months = useMemo(() => {
    const groups = new Map();
    const ordered = [...records].sort((a, b) =>
      new Date(recordDate(b.record, b.kind)) - new Date(recordDate(a.record, a.kind)));
    for (const entry of ordered) {
      const date = recordDate(entry.record, entry.kind);
      if (!date) continue;
      const parts = partsInBrazil(date);
      const key = parts.year + "-" + parts.month;
      if (!groups.has(key)) groups.set(key, { key, label: dateLabel(date, { month: "long", year: "numeric" }), days: new Map() });
      const month = groups.get(key);
      const dayKey = parts.year + "-" + parts.month + "-" + parts.day;
      if (!month.days.has(dayKey)) month.days.set(dayKey, { key: dayKey, label: dateLabel(date, { weekday: "long", day: "numeric" }), records: [] });
      month.days.get(dayKey).records.push(entry);
    }
    return [...groups.values()].map(month => ({ ...month, days: [...month.days.values()] }));
  }, [records]);
  const latestEntry = [...records].sort((a, b) =>
    new Date(recordDate(b.record, b.kind)) - new Date(recordDate(a.record, a.kind)))[0];
  const latestRecord = latestEntry?.record;
  const creditedContributors = new Set(pullRequests.map(pr => pr.contributorDisplay).filter(name => name && name !== "Contribuidor Órbita")).size;
  const allCount = pullRequests.length + commits.length;
  return <div className="min-h-screen bg-[#081321] text-slate-100">
    <header className="orbita-workspace-header sticky top-0 z-30 border-b border-white/10 bg-[#081321]/95 shadow-lg shadow-black/10 backdrop-blur-xl">
      <nav className="mx-auto flex orbita-fluid flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <a href="/#/home" className="flex items-center gap-3 text-lg font-bold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-cyan-300 to-blue-600 text-slate-950">◉</span><span>Órbita <span className="text-cyan-300">Comércio Cloud</span></span></a>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <a href="/#/home" className="rounded-lg border border-white/15 px-3 py-2 hover:bg-white/5">Página inicial</a>
          <a href="/#/login" className="rounded-lg bg-cyan-300 px-4 py-2 font-bold text-slate-950 hover:bg-cyan-200">Entrar como cliente Órbita</a>
        </div>
      </nav>
    </header>
    <main className="mx-auto w-full orbita-fluid space-y-7 px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <a href="/#/home" className="inline-flex items-center gap-2 text-sm text-cyan-200 hover:text-white"><ArrowLeft size={16}/> Voltar à Órbita</a>
          <p className="mt-6 text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Histórico público do projeto</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Atualizações da Órbita</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-300">Veja as entregas integradas à main e, em uma visão separada, o histórico de commits.</p>
        </div>
        <a href={RELEASES_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold text-slate-100 hover:border-cyan-300/40 hover:bg-white/5"><Github size={17}/> Releases no GitHub <ArrowUpRight size={15}/></a>
      </div>

      <section className="rounded-3xl border border-cyan-300/25 bg-gradient-to-br from-[#10253a] to-[#101b2b] p-5 shadow-xl shadow-cyan-950/20 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-200"><span className="h-2 w-2 rounded-full bg-emerald-300"/> latest · atual</span>
            <h2 className="mt-4 text-2xl font-bold">Versão {packageInfo.version}</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">As entregas listadas primeiro foram integradas à branch principal. Consulte a aba de commits para acompanhar o histórico técnico.</p>
          </div>
          {latestRecord && <a href={latestRecord.html_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-200 hover:text-white">Abrir item mais recente <ArrowUpRight size={15}/></a>}
        </div>
        <div className="orbita-adaptive-grid mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-black/10 p-3"><p className="text-xs text-slate-400">PRs carregadas da main</p><p className="mt-1 text-lg font-semibold">{pullRequests.length}</p></div>
          <div className="rounded-xl border border-white/10 bg-black/10 p-3"><p className="text-xs text-slate-400">Commits carregados</p><p className="mt-1 text-lg font-semibold">{commits.length}</p></div>
          <div className="rounded-xl border border-white/10 bg-black/10 p-3"><p className="flex items-center gap-1 text-xs text-slate-400"><Users size={13}/> Contribuidores creditados (carregados)</p><p className="mt-1 text-lg font-semibold">{creditedContributors}</p></div>
        </div>
      </section>

      <section className="rounded-2xl border border-emerald-300/20 bg-emerald-300/[.04] p-5 sm:p-6">
        {developerError && <p role="alert" className="mt-4 rounded-xl border border-red-300/20 bg-red-950/30 p-3 text-sm text-red-200">{developerError}</p>}
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-200"> {t("updates.communityEyebrow")}</p><h2 className="mt-2 text-xl font-bold">{t("updates.developersHeading")}</h2><p className="mt-1 text-sm text-slate-400">{t("updates.developersDescription")}</p></div><span className="rounded-full bg-emerald-300/10 px-3 py-1 text-xs font-semibold text-emerald-100">{t("updates.developerCount",{count:developers.length})}</span></div>
        {developers.length ? <div className="orbita-adaptive-grid mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{developers.map((person,index) => <article key={person.displayName+index} className="rounded-xl border border-white/10 bg-[#101e2e] p-4">{person.avatarUrl && <img src={person.avatarUrl} alt="" className="mb-3 h-16 w-16 rounded-full object-cover"/>}<p className="font-semibold">{person.displayName}</p>{person.headline && <p className="mt-1 text-sm text-cyan-100">{person.headline}</p>}{person.bio && <p className="mt-2 text-sm text-slate-300">{person.bio}</p>}{person.experience && <p className="mt-2 whitespace-pre-line text-sm text-slate-400">{person.experience}</p>}{person.skills && <p className="mt-2 text-xs text-slate-400">{person.skills}</p>}<div className="mt-3 flex flex-wrap gap-3 text-sm">{person.linkedinUrl && <a href={person.linkedinUrl} target="_blank" rel="noreferrer" className="text-cyan-200 hover:underline">{t("updates.linkedin")} <ArrowUpRight size={13}/></a>}{person.websiteUrl && <a href={person.websiteUrl} target="_blank" rel="noreferrer" className="text-cyan-200 hover:underline">{t("updates.portfolio")} <ArrowUpRight size={13}/></a>}{person.contactEmail && <a href={"mailto:"+person.contactEmail} className="text-cyan-200 hover:underline">{t("updates.email")}</a>}</div>{person.activeSince && <p className="mt-3 text-xs text-slate-500">{t("updates.activeSince",{date:dateLabel(person.activeSince,{day:"2-digit",month:"2-digit",year:"numeric"})})}</p>}</article>)}</div> : <p className="mt-4 rounded-xl border border-dashed border-white/10 p-4 text-sm text-slate-400">{t("updates.noDevelopers")}</p>}
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="text-xl font-bold">Histórico do Órbita</h2><p className="mt-1 text-sm text-slate-400">As entregas para clientes e o histórico técnico ficam em visões separadas.</p></div>
          <button type="button" onClick={() => view === "all" ? (void loadPage(1, "pullRequests"), void loadPage(1, "commits")) : void loadPage(1, view)} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/5 disabled:opacity-50"><RefreshCw size={15}/> Atualizar</button>
        </div>
        <div role="tablist" aria-label="Filtrar atualizações" className="orbita-adaptive-grid mb-5 grid gap-3 md:grid-cols-3">
          <button type="button" role="tab" aria-selected={view === "all"} onClick={() => setView("all")} className={view === "all" ? "rounded-2xl border border-cyan-200/60 bg-cyan-300/15 p-4 text-left ring-1 ring-cyan-300/30" : "rounded-2xl border border-white/15 bg-white/[.03] p-4 text-left hover:border-cyan-200/40 hover:bg-white/[.05]"}>
            <span className="block text-sm font-semibold">Todos</span><span className="mt-1 block text-xs text-slate-400">PRs e commits carregados</span><span className="mt-3 block text-2xl font-bold">{allCount}</span>
          </button>
          <button type="button" role="tab" aria-selected={view === "pullRequests"} onClick={() => setView("pullRequests")} className={view === "pullRequests" ? "rounded-2xl border border-cyan-200/60 bg-cyan-300/15 p-4 text-left ring-1 ring-cyan-300/30" : "rounded-2xl border border-white/15 bg-white/[.03] p-4 text-left hover:border-cyan-200/40 hover:bg-white/[.05]"}>
            <span className="block text-sm font-semibold">Entregas publicadas · PRs na main</span><span className="mt-1 block text-xs text-slate-400">Integradas à versão principal</span><span className="mt-3 block text-2xl font-bold">{pullRequests.length}</span>
          </button>
          <button type="button" role="tab" aria-selected={view === "commits"} onClick={() => setView("commits")} className={view === "commits" ? "rounded-2xl border border-cyan-200/60 bg-cyan-300/15 p-4 text-left ring-1 ring-cyan-300/30" : "rounded-2xl border border-white/15 bg-white/[.03] p-4 text-left hover:border-cyan-200/40 hover:bg-white/[.05]"}>
            <span className="block text-sm font-semibold">Histórico técnico · commits</span><span className="mt-1 block text-xs text-slate-400">Alterações registradas no código</span><span className="mt-3 block text-2xl font-bold">{commits.length}</span>
          </button>
        </div>
        {error && <div role="alert" className="mb-4 rounded-xl border border-red-300/20 bg-red-950/30 p-4 text-sm text-red-200"><p>{error}</p><button type="button" className="mt-2 underline" onClick={() => view === "all" ? (void loadPage(1, "pullRequests"), void loadPage(1, "commits")) : void loadPage(1, view)}>Tentar novamente</button></div>}
        {busy && !records.length && <p role="status" className="flex items-center gap-2 rounded-xl border border-white/10 p-5 text-sm text-slate-300"><LoaderCircle className="animate-spin" size={17}/> Consultando {view === "pullRequests" ? "entregas integradas" : "histórico técnico"}…</p>}
        {!busy && !error && !records.length && <p className="rounded-xl border border-dashed border-white/15 p-6 text-sm text-slate-400">{view === "pullRequests" ? "Ainda não há PRs integradas à main." : "Nenhum commit encontrado na branch principal."}</p>}
        <div className="space-y-3">
          {months.map((month, monthIndex) => <details key={month.key} open={monthIndex === 0} className="overflow-hidden rounded-2xl border border-white/10 bg-[#101e2e]">
            <summary className="cursor-pointer list-none px-5 py-4 font-semibold capitalize marker:hidden"><span className="mr-3 text-cyan-300">▸</span>{month.label}<span className="ml-3 text-xs font-normal text-slate-400">{month.days.reduce((sum, day) => sum + day.records.length, 0)} {view === "all" ? "registro(s)" : view === "pullRequests" ? "entrega(s)" : "commit(s)"}</span></summary>
            <div className="space-y-2 border-t border-white/10 p-3 sm:p-4">
              {month.days.map(day => <details key={day.key} className="rounded-xl border border-white/10 bg-[#0b1725]">
                <summary className="cursor-pointer px-4 py-3 text-sm font-semibold capitalize">{day.label}<span className="ml-3 text-xs font-normal text-slate-400">{day.records.length} {view === "pullRequests" ? "entrega(s)" : "commit(s)"}</span></summary>
                <ol className="space-y-3 border-t border-white/10 p-3 sm:p-4">
                  {day.records.map(({ record, kind }) => {
                    const title = recordTitle(record, kind);
                    const description = recordDescription(record, kind);
                    const categories = categoriesFor(record, kind);
                    const date = recordDate(record, kind);
                    const status = kind === "pullRequests" ? "Integrada à main" : statusFor(record);
                    return <li key={recordId(record, kind)} className="rounded-xl border border-white/10 bg-[#122235] p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold leading-6">{title}</h3><span className={kind === "pullRequests" ? "rounded-full bg-emerald-300/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-200" : "rounded-full bg-blue-300/10 px-2 py-0.5 text-[11px] font-semibold text-blue-200"}>{status}</span></div>
                          {categories.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{categories.map(category => <span key={category} className="rounded-full border border-cyan-300/20 bg-cyan-300/5 px-2 py-0.5 text-[11px] font-medium text-cyan-100">{category}</span>)}</div>}
                          {description && <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">{description}</p>}
                          {kind === "pullRequests" && <p className="mt-3 text-xs text-slate-400">Contribuição: <span className="font-semibold text-slate-200">{record.contributorDisplay}</span>
                            {record.baseBranch && record.baseBranch !== "main" && <> · Integrada via {record.baseBranch}</>}</p>}
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-slate-300"><Clock3 size={13}/>{dateLabel(date, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })}</p>
                          {kind === "pullRequests"
                            ? <a className="mt-2 block text-xs text-cyan-200 hover:underline" href={record.html_url} target="_blank" rel="noreferrer">Abrir PR <ArrowUpRight className="inline" size={12}/></a>
                            : <><a className="mt-2 block text-xs text-cyan-200 hover:underline" href={record.html_url} target="_blank" rel="noreferrer">Abrir no GitHub <ArrowUpRight className="inline" size={12}/></a>{hasAuthenticatedUser && <button type="button" className="mt-2 text-xs font-semibold text-emerald-200 hover:underline disabled:opacity-50" disabled={detailLoading===record.sha} onClick={()=>void loadPrivateCommit(record.sha)}>{detailLoading===record.sha ? "Carregando…" : privateDetails[record.sha] ? "Atualizar detalhes DEV" : "Ver detalhes (DEV)"}</button>}</>
                          }
                        </div>
                      </div>
                      {privateDetails[record.sha] && <details className="mt-4 rounded-lg border border-emerald-300/20 bg-black/10 p-3">
                        <summary className="cursor-pointer text-sm font-semibold text-emerald-100">Arquivos alterados ({privateDetails[record.sha].files?.length || 0})</summary>
                        <div className="mt-3 space-y-3">{(privateDetails[record.sha].files || []).map(file => <article key={file.filename} className="rounded-lg border border-white/10 p-3"><p className="break-all text-xs font-semibold">{file.filename}</p><p className="mt-1 text-[11px] text-slate-400">{file.status} · +{file.additions} / −{file.deletions}</p>{file.patch && <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-all rounded bg-black/30 p-2 text-[11px] leading-5 text-slate-300">{file.patch}</pre>}</article>)}</div>
                      </details>}
                    </li>;
                  })}
                </ol>
              </details>)}
            </div>
          </details>)}
        </div>
        {(view === "all" ? hasMore.pullRequests || hasMore.commits : hasMore[view]) && <div className="mt-5 text-center"><button type="button" onClick={() => view === "all" ? (hasMore.pullRequests && void loadPage(nextPage.pullRequests, "pullRequests"), hasMore.commits && void loadPage(nextPage.commits, "commits")) : void loadPage(nextPage[view], view)} disabled={busy} className="rounded-xl border border-cyan-300/30 px-5 py-3 text-sm font-semibold text-cyan-100 hover:bg-cyan-300/10 disabled:opacity-50">{busy ? "Carregando…" : view === "all" ? "Carregar registros anteriores" : view === "pullRequests" ? "Carregar entregas anteriores" : "Carregar commits anteriores"}</button></div>}
        {busy && records.length > 0 && <p role="status" className="mt-3 text-center text-xs text-slate-400">Buscando mais registros…</p>}
      </section>
      <aside className="rounded-xl border border-white/10 bg-white/[.03] p-4 text-xs leading-5 text-slate-400">As entregas incluem PRs cujo commit de integração está presente na main, inclusive quando passaram primeiro por outra branch. Nome ou apelido de outros contribuidores só aparece quando a pessoa autoriza no modelo da PR; sem autorização, usamos “Contribuidor Órbita”. Os commits continuam acessíveis em uma visão técnica separada. Links externos para o repositório privado exigem acesso ao GitHub.</aside>
    </main>
  </div>;
}
