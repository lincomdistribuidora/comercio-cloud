import { FunctionsInventory } from "../components/FunctionsInventory";
import { AgendaAdministration } from "./PlatformAgenda";
import { useCallback, useEffect, useMemo, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { useTranslation } from "react-i18next";
import { repository } from "../application/repository";
import { Card, Button, Table, Cell } from "../components/ui";
import { firebase } from "../infrastructure/firebase";
import { QuoteSimulator } from "../components/QuoteSimulator";
import { createQuoteSelection, DEFAULT_QUOTE_PRICING } from "../domain/quoteCatalog";
import { PaymentAdministration } from "../components/PaymentAdministration";
import { PlatformBillingAdministration } from "../components/PlatformBillingAdministration";
import { UsageAssessmentAdministration } from "../components/UsageAssessmentAdministration";
import { NotificationAdministration } from "../components/NotificationAdministration";

const statusLabels = {
  active: "Ativo · mensalidade em dia",
  pending: "Inadimplente · em período de regularização",
  canceled: "Desativado · falta de pagamento",
  canceled_by_customer: "Cancelado pelo cliente",
  free: "Plano gratuito",
  unconfigured: "Cobrança não configurada",
};
const statusStyles = {
  active: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  pending: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  canceled: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
  canceled_by_customer: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  free: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  unconfigured: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
};

/** Painel global do operador: visão administrativa não confunde propriedade da loja com administração da plataforma. */
export function Platform({ user, section = "overview", onMembershipChanged, onNavigate }) {
  const { t } = useTranslation();
  const [agendaOpen, setAgendaOpen] = useState(false);
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [suggestionsError, setSuggestionsError] = useState("");
  const [quotePricing, setQuotePricing] = useState(DEFAULT_QUOTE_PRICING);
  const [pricingDraft, setPricingDraft] = useState({ page: "1.00", item: "0.01" });
  const [quoteIndustry, setQuoteIndustry] = useState("distributor");
  const [quoteSelection, setQuoteSelection] = useState(() => createQuoteSelection("distributor"));
  const [pricingLoading, setPricingLoading] = useState(false);
  const [pricingSaving, setPricingSaving] = useState(false);
  const [pricingMessage, setPricingMessage] = useState("");
  const [pricingError, setPricingError] = useState("");
  const [developerRows, setDeveloperRows] = useState({ pending: [], active: [] });
  const [developerLoading, setDeveloperLoading] = useState(false);
  const [developerError, setDeveloperError] = useState("");
  const [developerBusyUid, setDeveloperBusyUid] = useState("");
  const [developerAccessDrafts, setDeveloperAccessDrafts] = useState({});
  const [contributionOptOuts, setContributionOptOuts] = useState([]);
  const [transportApplications, setTransportApplications] = useState([]);
  const [transportApplicationError, setTransportApplicationError] = useState("");
  const [transportApplicationLoading, setTransportApplicationLoading] = useState(false);
  const [transportApplicationBusyUid, setTransportApplicationBusyUid] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const result = await repository.platform();
      setRows(Array.isArray(result) ? result : []);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadQuotePricing = useCallback(async () => {
    setPricingLoading(true);
    setPricingError("");
    try {
      const result = await httpsCallable(firebase.functions, "commercialPlans")({ action: "quote-pricing" });
      const loaded = { ...DEFAULT_QUOTE_PRICING, ...result.data };
      setQuotePricing(loaded);
      setPricingDraft({ page: (loaded.pagePriceCents / 100).toFixed(2), item: (loaded.itemPriceCents / 100).toFixed(2) });
    } catch (e) { setPricingError(e.message || "Não foi possível carregar os valores do orçamento."); }
    finally { setPricingLoading(false); }
  }, []);

  async function saveQuotePricing(event) {
    event.preventDefault();
    setPricingSaving(true);
    setPricingError("");
    setPricingMessage("");
    try {
      const pricing = {
        pagePriceCents: Math.round(Number(pricingDraft.page.replace(",", ".")) * 100),
        itemPriceCents: Math.round(Number(pricingDraft.item.replace(",", ".")) * 100),
      };
      if (Object.values(pricing).some(value => !Number.isSafeInteger(value) || value < 0 || value > 10000000)) throw new Error("Informe valores entre R$ 0,00 e R$ 100.000,00.");
      const result = await httpsCallable(firebase.functions, "commercialPlans")({ action: "save-quote-pricing", pricing });
      setQuotePricing({ ...DEFAULT_QUOTE_PRICING, ...result.data });
      setPricingDraft({ page: (result.data.pagePriceCents / 100).toFixed(2), item: (result.data.itemPriceCents / 100).toFixed(2) });
      setPricingMessage("Valores do orçamento atualizados para a página pública.");
    } catch (e) { setPricingError(e.message || "Não foi possível salvar os valores do orçamento."); }
    finally { setPricingSaving(false); }
  }

  const reloadSuggestions = useCallback(async () => {
    setSuggestionsLoading(true);
    try {
      const result = await repository.industrySuggestions("list");
      setSuggestions(Array.isArray(result) ? result : []);
      setSuggestionsError("");
    } catch (e) { setSuggestionsError(e.message); }
    finally { setSuggestionsLoading(false); }
  }, []);

  useEffect(() => {
    if (!user.platformAdmin) return;
    const timer = window.setTimeout(() => { void reload(); void reloadSuggestions(); }, 0);
    return () => window.clearTimeout(timer);
  }, [user, reload, reloadSuggestions]);

  const reloadTransportApplications = useCallback(async () => {
    setTransportApplicationLoading(true); setTransportApplicationError("");
    try {
      const result = await httpsCallable(firebase.functions, "transportEnrollment")({ action: "list" });
      setTransportApplications(result.data?.applications || []);
    } catch (cause) { setTransportApplicationError(cause.message || "Não foi possível carregar as solicitações de transporte."); }
    finally { setTransportApplicationLoading(false); }
  }, []);
  async function decideTransportApplication(uid, decision) {
    setTransportApplicationBusyUid(uid); setTransportApplicationError("");
    try {
      await httpsCallable(firebase.functions, "transportEnrollment")({ action: "decide", uid, decision });
      await reloadTransportApplications();
      await onMembershipChanged?.();
    } catch (cause) { setTransportApplicationError(cause.message || "Não foi possível atualizar a solicitação."); }
    finally { setTransportApplicationBusyUid(""); }
  }
  useEffect(() => {
    if (section !== "transport") return;
    const timer = window.setTimeout(() => { void reloadTransportApplications(); }, 0);
    return () => window.clearTimeout(timer);
  }, [section, reloadTransportApplications]);
  const reloadDevelopers = useCallback(async () => {
    setDeveloperLoading(true); setDeveloperError("");
    try {
      const call = httpsCallable(firebase.functions, "developerContributions");
      const [pending, active, optOuts] = await Promise.all([
        call({ action: "list", status: "pending" }),
        call({ action: "list", status: "active" }),
        httpsCallable(firebase.functions,"partnerEnrollment")({ action:"contributionAudit" }),
      ]);
      setDeveloperRows({ pending: pending.data?.developers || [], active: active.data?.developers || [] });
      setContributionOptOuts(optOuts.data?.optOuts || []);
    } catch (cause) { setDeveloperError(cause.message || "Não foi possível carregar os perfis DEV."); }
    finally { setDeveloperLoading(false); }
  }, []);
  function developerAccessFor(item) { return developerAccessDrafts[item.id] || { branchOnly: item.accessSettings?.branchOnly !== false, repositoryWrite: item.accessSettings?.repositoryWrite === true }; }
  function updateDeveloperAccess(uid, key, checked) {
    setDeveloperAccessDrafts(current => {
      const currentSettings = current[uid] || { branchOnly: true, repositoryWrite: false };
      if (key === "branchOnly") return { ...current, [uid]: { branchOnly: checked, repositoryWrite: checked ? false : currentSettings.repositoryWrite } };
      return { ...current, [uid]: { branchOnly: checked ? false : currentSettings.branchOnly, repositoryWrite: checked } };
    });
  }
  async function decideDeveloper(uid, decision, accessSettings) {
    if (decision === "approve" && accessSettings?.repositoryWrite && !window.confirm("A permissão Write dará leitura e escrita no repositório inteiro. Sem proteção do GitHub, pode permitir push direto em main. Deseja prosseguir?")) return;
    setDeveloperBusyUid(uid); setDeveloperError("");
    try {
      await httpsCallable(firebase.functions, "developerContributions")({ action: "decide", uid, decision, accessSettings });
      await reloadDevelopers();
    } catch (cause) { setDeveloperError(cause.message || "Não foi possível atualizar o perfil DEV."); }
    finally { setDeveloperBusyUid(""); }
  }

  async function syncDeveloperAccess(uid, accessSettings) {
    if (accessSettings?.repositoryWrite && !window.confirm("A permissão Write dará leitura e escrita no repositório inteiro. Sem proteção do GitHub, pode permitir push direto em main. Deseja prosseguir?")) return;
    setDeveloperBusyUid(uid); setDeveloperError("");
    try {
      await httpsCallable(firebase.functions, "developerContributions")({ action: "syncAccess", uid, accessSettings });
      await reloadDevelopers();
    } catch (cause) { setDeveloperError(cause.message || "Não foi possível configurar o acesso GitHub."); }
    finally { setDeveloperBusyUid(""); }
  }

  useEffect(() => {
    if (section !== "developers" || !user.platformAdmin) return;
    const timer = window.setTimeout(() => { void reloadDevelopers(); }, 0);
    return () => window.clearTimeout(timer);
  }, [section, user, reloadDevelopers]);

  useEffect(() => {
    if (section !== "plans" || !user.platformAdmin) return;
    const timer = window.setTimeout(() => { void loadQuotePricing(); }, 0);
    return () => window.clearTimeout(timer);
  }, [section, user, loadQuotePricing]);

  const counts = useMemo(() => rows.reduce((acc, row) => {
    const status = row.billingStatus || (row.plan === "free" ? "free" : "unconfigured");
    acc.total++;
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, { total: 0, active: 0, pending: 0, canceled: 0, canceled_by_customer: 0, free: 0, unconfigured: 0 }), [rows]);

  const filtered = useMemo(() => rows.filter(row => {
    const status = row.billingStatus || (row.plan === "free" ? "free" : "unconfigured");
    const matchesStatus = filter === "all" || status === filter || (filter === "canceled" && status === "canceled_by_customer");
    const needle = query.trim().toLowerCase();
    const matchesQuery = !needle || [row.name, row.ownerEmail, row.ownerUid, row.id].some(value => String(value || "").toLowerCase().includes(needle));
    return matchesStatus && matchesQuery;
  }), [rows, filter, query]);

  if (!user.platformAdmin) return <Card>{t("denied")}</Card>;

  return (
    <div className="space-y-6">
{section === "agenda" && <AgendaAdministration />}
{section === "overview" && <>
      <details className="rounded-2xl border border-slate-500/30 p-4" onToggle={e => setAgendaOpen(e.currentTarget.open)}>
        <summary className="cursor-pointer font-semibold">Agenda da plataforma</summary>
        {agendaOpen && <div className="mt-4"><AgendaAdministration /></div>}
      </details>
      <Card title="Administração da plataforma">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><p className="text-sm text-slate-500 dark:text-slate-300">Acompanhe os estabelecimentos cadastrados, os responsáveis e a situação de cobrança. A consulta administrativa atual lista até 500 estabelecimentos.</p><p className="mt-2 text-sm"><b>{t("email")}:</b> {user.email}</p></div>
          <Button secondary disabled={loading} onClick={reload}>{loading ? "Atualizando…" : t("refresh")}</Button>
        </div>
        {error && <p role="alert" className="mt-4 text-red-600">{error}</p>}
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        {[["Estabelecimentos", counts.total, "all"],["Ativos", counts.active, "active"],["Pendentes", counts.pending, "pending"],["Cancelados", counts.canceled + counts.canceled_by_customer, "canceled"],["Gratuitos", counts.free, "free"],["Sem cobrança", counts.unconfigured, "unconfigured"]].map(([label,value,key]) => (
          <button key={key} type="button" onClick={() => {setFilter(key); onNavigate?.("platformEstablishments");}} className={`rounded-2xl border p-4 text-left transition ${filter === key ? "border-brand bg-mist" : "border-slate-200 dark:border-slate-700 bg-surface hover:border-slate-400"}`}>
            <p className="text-xs text-slate-500 dark:text-slate-300">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
          </button>
        ))}
      </div>


</>}
{section === "establishments" && <>
      <Card title="Estabelecimentos cadastrados">
        <div className="mb-5 flex flex-wrap gap-3">
          <input aria-label="Buscar estabelecimento ou responsável" className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-transparent px-3 py-2 text-sm dark:border-slate-700" placeholder="Buscar por empresa, e-mail ou ID…" value={query} onChange={e => setQuery(e.target.value)} />
          <select aria-label="Filtrar situação" className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm dark:border-slate-700" value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="all">Todas as situações</option><option value="active">Ativos</option><option value="pending">Pendentes</option><option value="canceled">Desativados por inadimplência</option><option value="canceled_by_customer">Cancelados pelo cliente</option><option value="free">Gratuitos</option><option value="unconfigured">Sem cobrança configurada</option>
          </select>
        </div>
        {loading && <p role="status" className="mb-3 text-sm text-slate-500">Carregando estabelecimentos…</p>}
        {!loading && rows.length === 0 && !error && <p className="mb-4 rounded-xl border border-dashed border-slate-300 p-5 text-sm text-slate-500 dark:border-slate-700">A consulta administrativa não encontrou documentos na coleção de estabelecimentos. Cadastre uma empresa com uma conta de cliente e atualize esta lista. Se você já possui empresas cadastradas, vamos verificar a consulta e as permissões da função no servidor.</p>}
        <Table headers={["Estabelecimento","Responsável","Plano","Situação","Dias em atraso","Cadastro"]} empty={!filtered.length}>
          {filtered.map(row => {
            const status = row.billingStatus || (row.plan === "free" ? "free" : "unconfigured");
            return <tr key={row.id}>
              <Cell><div className="font-semibold">{row.name || "Sem nome"}</div><div className="mt-1 text-xs text-slate-400">{row.id}</div></Cell>
              <Cell><div>{row.ownerEmail || "E-mail indisponível"}</div><div className="mt-1 text-xs text-slate-400">{row.ownerUid || ""}</div></Cell>
              <Cell>{t("plans." + row.plan) || row.plan || "—"}</Cell>
              <Cell><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[status] || statusStyles.unconfigured}`}>{statusLabels[status] || statusLabels.unconfigured}</span></Cell>
              <Cell>{Number.isFinite(row.daysOverdue) ? row.daysOverdue : "—"}</Cell>
              <Cell>{row.createdAt ? new Date(row.createdAt).toLocaleDateString("pt-BR") : "—"}</Cell>
            </tr>;
          })}
        </Table>
        <p className="mt-4 text-xs leading-relaxed text-slate-500">Regra de referência: até 30 dias de atraso = ativo; de 31 a 60 = pendente; acima de 60 = cancelado. A situação só pode ser calculada quando houver uma data de vencimento registrada. A baixa automática e a confirmação de pagamentos dependem da integração com o meio de cobrança.</p>
      </Card>


</>}
{section === "suggestions" && <>
      <Card title="Sugestões de segmentos e funcionalidades">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-500 dark:text-slate-300">Respostas enviadas pelo formulário público da página inicial. Somente operadores da plataforma podem consultar estes dados.</p>
          <Button secondary disabled={suggestionsLoading} onClick={reloadSuggestions}>{suggestionsLoading ? "Atualizando…" : "Atualizar sugestões"}</Button>
        </div>
        {suggestionsError && <p role="alert" className="mt-3 text-sm text-red-600">{suggestionsError}</p>}
        {!suggestionsLoading && !suggestions.length && !suggestionsError && <p className="mt-4 rounded-xl border border-dashed border-slate-300 p-5 text-sm text-slate-500 dark:border-slate-700">Ainda não há sugestões recebidas.</p>}
        <div className="mt-4 space-y-4">
          {suggestions.map(item => <article key={item.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h3 className="font-semibold">{item.segment === "other" ? item.otherSegment : item.segment}</h3><p className="mt-1 text-xs text-slate-500">{item.category === "services" ? "Serviços" : item.category === "products" ? "Venda de produtos" : item.category === "both" ? "Serviços e produtos" : "Outro"} · {item.createdAt ? new Date(item.createdAt).toLocaleString("pt-BR") : "Data não disponível"}</p></div>
              <select aria-label="Situação da sugestão" className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm dark:border-slate-700" value={item.status || "new"} onChange={async e => { try { await repository.industrySuggestions("update", { id: item.id, status: e.target.value }); await reloadSuggestions(); } catch (error) { setSuggestionsError(error.message); } }}>
                <option value="new">Nova</option><option value="reviewing">Em análise</option><option value="planned">Planejada</option><option value="not_planned">Não planejada</option>
              </select>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm">{item.desiredFeatures}</p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
              {item.businessName && <span>Empresa: {item.businessName}</span>}{item.contactName && <span>Contato: {item.contactName}</span>}{item.email && <span>E-mail: {item.email}</span>}{item.city && <span>Local: {item.city}</span>}
            </div>
          </article>)}
        </div>
      </Card>


</>}
      {section === "developers" && <Card title="Desenvolvedores Órbita">
        <FunctionsInventory admin />
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="max-w-3xl text-sm leading-6 text-slate-500 dark:text-slate-300">Analise solicitações de sócios e gerencie os perfis ativos. Somente a administração da plataforma pode aprovar ou desativar um perfil.</p><Button secondary disabled={developerLoading} onClick={reloadDevelopers}>{developerLoading ? "Atualizando…" : "Atualizar lista"}</Button></div>
        {developerError && <p role="alert" className="mt-4 text-sm text-red-600">{developerError}</p>}
        {developerLoading && <p role="status" className="mt-4 text-sm text-slate-500">Carregando solicitações e perfis ativos…</p>}
        <h3 className="mt-6 text-lg font-semibold">Solicitações pendentes ({developerRows.pending.length})</h3>
        {!developerLoading && !developerRows.pending.length && <p className="mt-2 rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-700">Nenhuma solicitação pendente.</p>}
        <div className="mt-3 space-y-3">{developerRows.pending.map(item => {
          const settings = developerAccessFor(item);
          return <article key={item.id} className="rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
            <div className="flex flex-wrap items-start justify-between gap-4"><div><h4 className="font-semibold">{item.displayName}</h4><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{item.email || item.id}</p><a className="mt-1 inline-block text-sm text-blue-700 underline dark:text-blue-300" href={item.githubUrl} target="_blank" rel="noreferrer">GitHub @{item.githubUsername}</a><p className="mt-1 text-xs text-slate-500">Branch pessoal sugerida: dev-orbita-{item.githubUsername.toLowerCase()}</p></div></div>
            <fieldset className="mt-4 rounded-lg border border-amber-200 p-3 dark:border-amber-900"><legend className="px-1 text-sm font-semibold">Permissões para aprovar</legend>
              <label className="flex items-start gap-2 py-1 text-sm"><input type="checkbox" checked={settings.branchOnly} onChange={event => updateDeveloperAccess(item.id, "branchOnly", event.target.checked)} /><span><b>Limitar gravação à branch pessoal</b><span className="block text-xs text-slate-500">Cria a branch dev-orbita-{item.githubUsername.toLowerCase()} e restringe gravação às branches pessoais ativas.</span></span></label>
              <label className="flex items-start gap-2 py-1 text-sm"><input type="checkbox" checked={settings.repositoryWrite} onChange={event => updateDeveloperAccess(item.id, "repositoryWrite", event.target.checked)} /><span><b>Permitir gravação em todo o repositório</b><span className="block text-xs text-slate-500">Concede escrita fora das branches pessoais reservadas; a main continuará exigindo PR e aprovação de um responsável.</span></span></label>
              <div className="mt-2 border-t border-amber-200 pt-2 text-xs text-slate-600 dark:border-amber-900 dark:text-slate-300">O Órbita aplicará rulesets no GitHub antes de enviar o convite. A main exigirá PR com aprovação do code owner. O convite precisa ser aceito.</div>
              <div className="mt-3 flex gap-2"><Button disabled={developerBusyUid===item.id} onClick={()=>decideDeveloper(item.id,"approve",settings)}>{developerBusyUid===item.id ? "Salvando…" : "Aprovar com estas permissões"}</Button><Button secondary disabled={developerBusyUid===item.id} onClick={()=>decideDeveloper(item.id,"reject")}>Recusar</Button></div>
            </fieldset>
          </article>;
        })}</div>
        <h3 className="mt-8 text-lg font-semibold">Desenvolvedores ativos ({developerRows.active.length})</h3>
        {!developerLoading && !developerRows.active.length && <p className="mt-2 rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-700">Nenhum perfil DEV ativo.</p>}
        <div className="mt-3 space-y-3">{developerRows.active.map(item => {
          const settings = developerAccessFor(item);
          const githubStatus = item.githubAccessStatus === "granted" ? "Acesso concedido" : item.githubAccessStatus === "invited" ? "Convite enviado; aguardando aceitação" : item.githubAccessStatus === "simulated" ? "Simulado no emulador; sem acesso real" : item.githubAccessStatus === "revoked" ? "Acesso revogado" : "Sem acesso GitHub configurado";
          return <article key={item.id} className="rounded-xl border border-emerald-200 p-4 dark:border-emerald-900">
            <div className="flex flex-wrap items-start justify-between gap-4"><div><h4 className="font-semibold">{item.displayName}</h4><p className="mt-1 text-sm text-slate-500">{item.email || item.id} · @{item.githubUsername}</p><p className="mt-1 text-xs text-slate-500">Branch pessoal: {item.branchName || "dev-orbita-"+item.githubUsername.toLowerCase()}</p><p className="mt-1 text-xs text-amber-700 dark:text-amber-300">GitHub: {githubStatus}</p>{item.githubInvitationUrl && <a className="mt-1 inline-block text-xs text-blue-700 underline dark:text-blue-300" href={item.githubInvitationUrl} target="_blank" rel="noreferrer">Abrir convite GitHub</a>}</div><Button secondary disabled={developerBusyUid===item.id} onClick={()=>decideDeveloper(item.id,"deactivate")}>Desativar perfil</Button></div>
            <fieldset className="mt-4 rounded-lg border border-slate-200 p-3 dark:border-slate-700"><legend className="px-1 text-sm font-semibold">Política de acesso</legend>
              <label className="flex items-start gap-2 py-1 text-sm"><input type="checkbox" checked={settings.branchOnly} onChange={event => updateDeveloperAccess(item.id, "branchOnly", event.target.checked)} /><span><b>Somente branch pessoal</b><span className="block text-xs text-slate-500">Rulesets do GitHub isolam gravação nesta branch e bloqueiam criação/alteração das demais branches.</span></span></label>
              <label className="flex items-start gap-2 py-1 text-sm"><input type="checkbox" checked={settings.repositoryWrite} onChange={event => updateDeveloperAccess(item.id, "repositoryWrite", event.target.checked)} /><span><b>Escrita em todo o repositório</b><span className="block text-xs text-slate-500">Escrita ampla fora das branches pessoais reservadas. A main continua protegida por PR e aprovação.</span></span></label>
              <div className="mt-3 flex flex-wrap gap-2"><Button disabled={developerBusyUid===item.id} onClick={()=>syncDeveloperAccess(item.id,settings)}>{developerBusyUid===item.id ? "Configurando…" : "Salvar e configurar GitHub"}</Button></div>
            </fieldset>
          </article>;
        })}</div>

        <h3 className="mt-8 text-lg font-semibold">Colaboradores fora do modelo financeiro padrão ({contributionOptOuts.length})</h3>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">Sócios que optaram por contribuir com código/serviços sem aderir à sociedade, às comissões padrão ou à bonificação. Custos de consumo podem continuar sendo cobrados conforme o uso.</p>
        {!developerLoading && !contributionOptOuts.length && <p className="mt-2 rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-700">Nenhum opt-out registrado.</p>}
        <div className="mt-3 space-y-2">{contributionOptOuts.map(item=><div key={item.uid} className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-900 dark:bg-amber-950/30"><b>{item.name || "Sócio sem nome público"}</b><span className="ml-2 text-slate-500">{item.email || item.uid}</span><p className="mt-1 text-xs text-slate-600 dark:text-slate-300">Perfis: {[item.profiles?.commercial&&"Representante comercial",item.profiles?.developer&&"Desenvolvedor"].filter(Boolean).join(", ") || "Não informado"} · Modelo: {item.contributionModel}{item.updatedAt ? " · Atualizado em "+new Date(item.updatedAt).toLocaleString("pt-BR") : ""}</p></div>)}</div>
        <p className="mt-5 rounded-xl bg-amber-50 p-4 text-xs leading-5 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">A integração cria a branch pessoal, aplica rulesets e só então envia o convite. A opção limitada impede gravação em outras branches. A main exige PR, uma aprovação de code owner e aprovação após o último push. Repositórios privados precisam de GitHub Pro ou superior e o token precisa de Administration: write e Contents: write. O convidado precisa aceitar o convite.</p>
      </Card>}
      {section === "billing" && <PlatformBillingAdministration />}
      {section === "usage" && <UsageAssessmentAdministration />}
      {section === "payments" && <PaymentAdministration />}
      {section === "plans" && <div className="space-y-6">
        <Card title="Planos e assinaturas">
          <p className="text-sm leading-6 text-slate-500 dark:text-slate-300">Monte a mesma estimativa por segmento que os clientes veem na página pública. Os valores abaixo definem o preço mensal de cada página e de cada componente e são aplicados automaticamente ao simulador público.</p>
          <form onSubmit={saveQuotePricing} className="mt-5 grid gap-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-700 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <label className="block text-sm font-medium">Valor mensal por página (R$)
              <input aria-label="Valor mensal por página em reais" type="number" min="0" max="100000" step="0.01" required value={pricingDraft.page} onChange={event => setPricingDraft(current => ({ ...current, page: event.target.value }))} className="mt-1 block w-full rounded-xl border border-slate-300 bg-surface px-3 py-2 dark:border-slate-700"/>
            </label>
            <label className="block text-sm font-medium">Valor mensal por componente (R$)
              <input aria-label="Valor mensal por componente em reais" type="number" min="0" max="100000" step="0.01" required value={pricingDraft.item} onChange={event => setPricingDraft(current => ({ ...current, item: event.target.value }))} className="mt-1 block w-full rounded-xl border border-slate-300 bg-surface px-3 py-2 dark:border-slate-700"/>
            </label>
            <Button disabled={pricingLoading || pricingSaving}>{pricingSaving ? "Salvando…" : "Salvar valores"}</Button>
          </form>
          {pricingLoading && <p role="status" className="mt-3 text-sm text-slate-500">Carregando valores salvos…</p>}
          {pricingError && <p role="alert" className="mt-3 text-sm text-red-600">{pricingError}</p>}
          {pricingMessage && <p role="status" className="mt-3 text-sm text-emerald-700 dark:text-emerald-300">{pricingMessage}</p>}
        </Card>
        <Card>
          <QuoteSimulator selectedIndustry={quoteIndustry} setSelectedIndustry={setQuoteIndustry} selection={quoteSelection} setSelection={setQuoteSelection} pricing={quotePricing}/>
        </Card>
      </div>}
      {section === "notifications" && <NotificationAdministration />}
      {section === "transport" && <Card title="Solicitações de transporte coletivo">
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="max-w-3xl text-sm text-slate-500 dark:text-slate-300">Aprove ou recuse novos órgãos gestores, sindicatos e empresas. A aprovação cria o espaço de trabalho e libera os módulos do segmento.</p><Button secondary disabled={transportApplicationLoading} onClick={reloadTransportApplications}>{transportApplicationLoading ? "Atualizando…" : "Atualizar lista"}</Button></div>
        {transportApplicationError && <p role="alert" className="mt-4 text-sm text-red-600">{transportApplicationError}</p>}
        {transportApplicationLoading && <p role="status" className="mt-4 text-sm text-slate-500">Carregando solicitações…</p>}
        {!transportApplicationLoading && transportApplications.length === 0 && <p className="mt-4 rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-700">Nenhuma solicitação pendente.</p>}
        <div className="mt-4 space-y-3">{transportApplications.map(item => <article key={item.id} className="rounded-xl border border-cyan-800/30 p-4">
          <h3 className="font-semibold">{item.name}</h3><p className="mt-1 text-sm">{item.email} · {item.profile?.customerType === "authority" ? "Órgão Gestor" : item.profile?.customerType === "union" ? "Sindicato" : "Empresa de ônibus"}</p>
          <p className="mt-1 text-sm text-slate-500">{item.profile?.organizationName || item.name}{[item.profile?.city,item.profile?.state,item.profile?.country].filter(Boolean).length ? " · " + [item.profile?.city,item.profile?.state,item.profile?.country].filter(Boolean).join(", ") : ""}</p>
          <div className="mt-3 flex gap-2"><Button disabled={transportApplicationBusyUid === item.id} onClick={() => decideTransportApplication(item.id,"approve")}>{transportApplicationBusyUid === item.id ? "Salvando…" : "Aprovar e liberar módulos"}</Button><Button secondary disabled={transportApplicationBusyUid === item.id} onClick={() => decideTransportApplication(item.id,"reject")}>Recusar</Button></div>
        </article>)}</div>
      </Card>}

    </div>
  );
}

