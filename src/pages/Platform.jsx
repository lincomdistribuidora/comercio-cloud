import { Autocomplete } from "../components/Autocomplete";
import { PlanCatalog } from "../components/PlanCatalog";
import { PLANS } from "../domain/plans";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { repository } from "../application/repository";
import { Card, Button, Field, Table, Cell } from "../components/ui";
import { isFirebase } from "../infrastructure/firebase";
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
export function Platform({ user, run, busy, section = "overview" }) {
  const { t } = useTranslation();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [suggestionsError, setSuggestionsError] = useState("");

  async function reload() {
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
  }

  async function reloadSuggestions() {
    setSuggestionsLoading(true);
    try {
      const result = await repository.industrySuggestions("list");
      setSuggestions(Array.isArray(result) ? result : []);
      setSuggestionsError("");
    } catch (e) { setSuggestionsError(e.message); }
    finally { setSuggestionsLoading(false); }
  }

  useEffect(() => {
    if (user.platformAdmin) { reload(); reloadSuggestions(); }
  }, [user.uid]);

  const counts = useMemo(() => rows.reduce((acc, row) => {
    const status = row.billingStatus || (row.plan === "free" ? "free" : "unconfigured");
    acc.total++;
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, { total: 0, active: 0, pending: 0, canceled: 0, canceled_by_customer: 0, free: 0, unconfigured: 0 }), [rows]);

  const filtered = useMemo(() => rows.filter(row => {
    const status = row.billingStatus || (row.plan === "free" ? "free" : "unconfigured");
    const matchesStatus = filter === "all" || status === filter;
    const needle = query.trim().toLowerCase();
    const matchesQuery = !needle || [row.name, row.ownerEmail, row.ownerUid, row.id].some(value => String(value || "").toLowerCase().includes(needle));
    return matchesStatus && matchesQuery;
  }), [rows, filter, query]);

  if (!user.platformAdmin) return <Card>{t("denied")}</Card>;

  return (
    <div className="space-y-6">
{section === "overview" && <>
      <Card title="Administração da plataforma">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><p className="text-sm text-slate-500 dark:text-slate-300">Acompanhe os estabelecimentos cadastrados, os responsáveis e a situação de cobrança.</p><p className="mt-2 text-sm"><b>{t("email")}:</b> {user.email}</p></div>
          <Button secondary disabled={loading} onClick={reload}>{loading ? "Atualizando…" : t("refresh")}</Button>
        </div>
        {error && <p role="alert" className="mt-4 text-red-600">{error}</p>}
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        {[["Estabelecimentos", counts.total, "all"],["Ativos", counts.active, "active"],["Pendentes", counts.pending, "pending"],["Cancelados", counts.canceled, "canceled"],["Gratuitos", counts.free, "free"],["Sem cobrança", counts.unconfigured, "unconfigured"]].map(([label,value,key]) => (
          <button key={key} type="button" onClick={() => setFilter(key)} className={`rounded-2xl border p-4 text-left transition ${filter === key ? "border-brand bg-mist" : "border-slate-200 dark:border-slate-700 bg-surface hover:border-slate-400"}`}>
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
      {section === "billing" && <PlatformBillingAdministration />}
      {section === "usage" && <UsageAssessmentAdministration />}
      {section === "payments" && <PaymentAdministration />}
      {section === "plans" && <Card title={t("subscriptions.title")}>
        <p className="mb-5 text-sm">{t("subscriptions.localNotice")}</p>
        <PlanCatalog />
        {!isFirebase && <form className="mt-6 grid gap-4 sm:grid-cols-3" onSubmit={async e => {
          e.preventDefault();
          const values = Object.fromEntries(new FormData(e.currentTarget));
          if (await run("setPlan", values)) reload();
        }}>
          <Field label={t("subscriptions.account")}><Autocomplete name="tenantId" required options={rows.map(row => ({value:row.id,label:row.name,description:row.id.slice(0,8)}))}/></Field>
          <Field label={t("platform.plan")}><select name="plan">{Object.keys(PLANS).map(id => <option key={id} value={id}>{t("plans." + id)}</option>)}</select></Field>
          <Button disabled={busy}>{t("subscriptions.applyTest")}</Button>
        </form>}
        <p className="mt-4 text-sm">{t("subscriptions.scope")}</p><p className="mt-3 text-sm">{t("subscriptions.aiNotice")}</p>
      </Card>}
      {section === "notifications" && <NotificationAdministration />}
    </div>
  );
}
