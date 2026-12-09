import { useCallback, useEffect, useState } from "react";
import { useClock } from "../application/useClock";
import { onAuthStateChanged } from "firebase/auth";
import { httpsCallable } from "firebase/functions";
import { ArrowLeft, BadgeCheck, Copy, HeartHandshake, QrCode, RefreshCw } from "lucide-react";
import { firebase } from "../infrastructure/firebase";

const money = cents => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dateTime = value => value ? new Date(value).toLocaleString("pt-BR") : "—";
const dateInputValue = value => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
const defaultHistoryStart = () => { const date = new Date(); date.setDate(date.getDate() - 6); return dateInputValue(date); };
const defaultHistoryEnd = () => dateInputValue(new Date());
const formatAmountField = digits => (Number(digits || 0) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const amountDigits = value => String(value || "").replace(/[^0-9]/g, "").slice(0, 11);
const createPix = httpsCallable(firebase.functions, "createSponsorPix");
const readStatus = httpsCallable(firebase.functions, "getSponsorPaymentStatus");
const readHistory = httpsCallable(firebase.functions, "getSponsorPayments");
const readPaymentConfig = httpsCallable(firebase.functions, "getSponsorPaymentConfig");
const savePaymentEnvironment = httpsCallable(firebase.functions, "setSponsorPaymentEnvironment");
const statusLabel = status => ({
  approved: "Confirmado",
  pending: "Aguardando pagamento",
  action_required: "Aguardando pagamento",
  processed: "Em processamento",
  creating: "Preparando cobrança",
  expired: "Encerrado pelo prazo mensal",
  cancelled: "Cancelado",
  creation_failed: "Falha ao gerar cobrança",
}[status] || status || "Em processamento");

export function SponsorPage() {
  const now = useClock();
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [payment, setPayment] = useState(null);
  const [accountState, setAccountState] = useState(null);
  const account = accountState?.uid === user?.uid ? accountState : null;
  const history = account?.history || [];
  const paymentConfig = account?.paymentConfig || {
    environment: null,
    canManage: false,
    loading: Boolean(user),
  };
  const [historyFilter, setHistoryFilter] = useState("active");
  const [historyStartDate, setHistoryStartDate] = useState(defaultHistoryStart);
  const [historyEndDate, setHistoryEndDate] = useState(defaultHistoryEnd);
  const [view, setView] = useState(() => window.location.hash.includes("/confirmado") ? "history" : "form");
  const [amount, setAmount] = useState("1000");
  const [sponsorshipType, setSponsorshipType] = useState("monthly");
  const [sponsorDescription, setSponsorDescription] = useState("");
  const [setupGuide, setSetupGuide] = useState(false);
  const updateAccount = useCallback((update) => {
    setAccountState((current) => {
      const base = current?.uid === user?.uid
        ? current
        : { uid: user?.uid, history: [], paymentConfig: { environment: null, canManage: false, loading: true } };
      return { ...base, ...(typeof update === "function" ? update(base) : update) };
    });
  }, [user?.uid]);
  const setHistory = useCallback((value) => updateAccount({ history: value }), [updateAccount]);
  const setPaymentConfig = useCallback((value) => updateAccount((current) => ({
    paymentConfig: typeof value === "function" ? value(current.paymentConfig) : value,
  })), [updateAccount]);

  useEffect(() => onAuthStateChanged(firebase.auth, value => {
    setUser(value);
    setAuthReady(true);
  }), []);

  useEffect(() => {
    const syncRoute = () => setView(window.location.hash.includes("/confirmado") ? "history" : "form");
    window.addEventListener("hashchange", syncRoute);
    return () => window.removeEventListener("hashchange", syncRoute);
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    readPaymentConfig().then(result => {
      if (active) setPaymentConfig({ ...result.data, loading: false });
    }).catch(() => {
      if (active) setPaymentConfig({ environment: null, canManage: false, loading: false });
    });
    readHistory().then(result => {
      if (active) setHistory(result.data.payments || []);
    }).catch(e => {
      if (active) setError(e.message || "Não foi possível carregar seu histórico.");
    });
    return () => { active = false; };
  }, [user, setHistory, setPaymentConfig]);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    try {
      const result = await readHistory();
      setHistory(result.data.payments || []);
    } catch (e) { setError(e.message || "Não foi possível carregar seu histórico."); }
  }, [user, setHistory]);

  function openHistory() {
    setView("history");
    window.location.hash = "/patrocinador/confirmado";
    loadHistory();
  }

  function openForm() {
    setView("form");
    window.location.hash = "/patrocinador";
    setPayment(null);
    setNotice("");
    setError("");
  }

  async function changePaymentEnvironment(environment) {
    if (environment === "production" && !window.confirm("ATENÇÃO: o ambiente de PRODUÇÃO pode gerar cobranças reais no Mercado Pago. Confirma ativar a produção?")) return;
    if (environment === "test" && !window.confirm("Alterar para TESTES? Novos pagamentos usarão somente as credenciais de teste.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await savePaymentEnvironment({ environment });
      setPaymentConfig(current => ({ ...current, environment: result.data.environment }));
      setPayment(null);
      setNotice(environment === "production" ? "Produção ativada." : "Ambiente de testes ativado.");
    } catch (e) { setError(e.message || "Não foi possível alterar o ambiente."); }
    finally { setBusy(false); }
  }

  async function generatePix(event) {
    event.preventDefault();
    const amountCents = Number(amount);
    const numericAmount = amountCents / 100;
    if (!Number.isFinite(numericAmount) || !Number.isSafeInteger(amountCents) || amountCents < 100 || amountCents > 100000000) {
      setError("Informe um valor entre R$ 1,00 e R$ 1.000.000,00.");
      return;
    }
    setBusy(true); setError(""); setNotice(""); setPayment(null);
    try {
      const result = await createPix({ amountCents, sponsorshipType, sponsorDescription: sponsorDescription.trim() });
      setPayment(result.data);
      setNotice("QR Code gerado. Após o pagamento, esta tela acompanhará a confirmação automaticamente.");
    } catch (e) {
      setError(e.message || "Não foi possível gerar o Pix.");
      setSetupGuide(true);
    } finally { setBusy(false); }
  }

  const paymentId = payment?.paymentId;
  const checkPayment = useCallback(async (silent = false) => {
    if (!paymentId) return;
    try {
      const result = await readStatus({ paymentId });
      setPayment(current => current ? { ...current, ...result.data } : current);
      if (result.data.status === "approved") {
        setNotice("Pagamento confirmado pelo Mercado Pago. Seu patrocínio já está registrado.");
        await loadHistory();
        setView("history");
        if (!window.location.hash.includes("/confirmado")) window.location.hash = "/patrocinador/confirmado";
      } else if (!silent) {
        setNotice("O Mercado Pago ainda não confirmou o pagamento. Esta tela continuará consultando automaticamente.");
      }
    } catch (e) {
      if (!silent) setError(e.message || "Não foi possível consultar o pagamento.");
    }
  }, [paymentId, loadHistory]);

  useEffect(() => {
    if (!payment?.paymentId || payment.status === "approved" || ["creation_failed", "expired", "cancelled"].includes(payment.status)) return undefined;
    let checking = false;
    const timer = window.setInterval(async () => {
      if (checking) return;
      checking = true;
      try { await checkPayment(true); } finally { checking = false; }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [checkPayment, payment?.paymentId, payment?.status]);

  const isMonthly = sponsorshipType === "monthly";
  const isActiveSponsorship = item => item.status === "approved" &&
    (item.sponsorshipType !== "monthly" || !(item.gracePeriodEndsAt || item.expiresAt) || new Date(item.gracePeriodEndsAt || item.expiresAt).getTime() > now);
  const historyGroups = {
    active: history.filter(isActiveSponsorship),
    paid: history.filter(item => Boolean(item.confirmedAt)),
    errors: history.filter(item => ["creation_failed", "rejected", "error", "failed"].includes(item.status)),
    inactive: history.filter(item => item.status === "expired"),
    cancelled: history.filter(item => item.status === "cancelled"),
    pending: history.filter(item => ["pending", "action_required", "creating", "in_process", "processed"].includes(item.status)),
  };
  const historyCards = [
    { id: "active", label: "Ativos", count: historyGroups.active.length },
    { id: "paid", label: "Pagos com sucesso", count: historyGroups.paid.length },
    { id: "errors", label: "Erros", count: historyGroups.errors.length },
    { id: "inactive", label: "Desativados", count: historyGroups.inactive.length },
    { id: "cancelled", label: "Cancelados", count: historyGroups.cancelled.length },
    { id: "pending", label: "Em processamento", count: historyGroups.pending.length },
  ];
  const isWithinHistoryPeriod = item => {
    const reference = item.confirmedAt || item.createdAt;
    if (!reference || !historyStartDate || !historyEndDate) return false;
    const timestamp = new Date(reference).getTime();
    const start = new Date(`${historyStartDate}T00:00:00`).getTime();
    const end = new Date(`${historyEndDate}T00:00:00`).getTime() + 24 * 60 * 60 * 1000;
    return Number.isFinite(timestamp) && Number.isFinite(start) && Number.isFinite(end) &&
      start < end && timestamp >= start && timestamp < end;
  };
  const visibleHistory = (historyGroups[historyFilter] || []).filter(isWithinHistoryPeriod);
  const periodPaidPayments = history.filter(item => item.confirmedAt && isWithinHistoryPeriod(item));
  const periodSponsoredCents = periodPaidPayments.reduce(
    (total, item) => total + Number(item.approvedAmountCents ?? item.amountCents ?? 0), 0,
  );
  const latestMonthlySponsorship = history
    .filter(item => item.sponsorshipType === "monthly" && item.confirmedAt)
    .sort((a, b) => (b.confirmedAt || "").localeCompare(a.confirmedAt || ""))[0] || null;
  const monthlyGraceEnd = latestMonthlySponsorship?.gracePeriodEndsAt;
  const monthlyExpiry = latestMonthlySponsorship?.validUntil || latestMonthlySponsorship?.expiresAt;
  const monthlyInGrace = latestMonthlySponsorship?.status === "approved" &&
    (latestMonthlySponsorship.billingStatus === "past_due" ||
      (monthlyExpiry && monthlyGraceEnd && now >= new Date(monthlyExpiry).getTime() &&
        now < new Date(monthlyGraceEnd).getTime()));

  return (
    <div className="min-h-screen bg-[#081321] text-slate-100">
      <header className="border-b border-white/10 bg-[#0b1928]">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <a href="/#/home" className="text-xl font-bold tracking-tight text-cyan-200">◉ Órbita</a>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <a href="/#/home" className="rounded-lg px-3 py-2 text-slate-300 hover:bg-white/5">Conhecer a plataforma</a>
            <a href="/#/parceiros" className="rounded-lg px-3 py-2 text-slate-300 hover:bg-white/5">Programa de parceiros</a>
            {user ? <a href="/#/app" className="rounded-lg border border-white/15 px-3 py-2 text-slate-200 hover:bg-white/5">Voltar à minha conta</a> : <a href="/?orbitaAfterLogin=businesses#/login" target="_blank" rel="noreferrer" className="rounded-lg border border-cyan-300/40 px-3 py-2 text-cyan-100 hover:bg-cyan-300/10">Quero ser patrocinador</a>}
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-5 py-10 sm:px-8 sm:py-14">
        {view === "history" ? <>
          <section className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-4 py-2 text-xs font-semibold uppercase tracking-[.16em] text-emerald-200">{payment?.status === "approved" ? <><BadgeCheck size={16}/> Pagamento reconhecido</> : "Área do patrocinador"}</span>
            <h1 className="mt-5 text-3xl font-bold sm:text-4xl">{payment?.status === "approved" ? "Obrigado por apoiar a Órbita!" : "Meus patrocínios"}</h1>
            <p className="mt-3 text-slate-300">{payment?.status === "approved" ? "Seu pagamento foi confirmado pelo Mercado Pago. Aqui você pode acompanhar tudo o que já patrocinou." : "Acompanhe os pagamentos e contribuições vinculados à sua conta Órbita."}</p>
          </section>
          {payment?.status === "approved" && <section className="mx-auto max-w-3xl rounded-2xl border border-emerald-300/30 bg-emerald-300/[.08] p-5 text-center">
            <p className="text-sm text-emerald-100">Patrocínio confirmado nesta sessão</p>
            <p className="mt-1 text-3xl font-bold">{money(payment.amountCents || 0)}</p>
            <p className="mt-1 text-sm text-slate-300">{payment.sponsorshipType === "monthly" ? "Mensal · 30 dias de validade + 3 dias de tolerância" : "Pagamento único · divulgação por 30 dias"}</p><p className="mt-4 text-sm leading-relaxed text-emerald-100">Para sua empresa aparecer na vitrine da página inicial, o pagamento não ativa a publicação automaticamente. Entre na sua conta, abra Empresas, edite a empresa desejada, marque “Divulgar esta empresa no carrossel da Órbita” e mantenha uma logo cadastrada.</p><a href="/#/app" className="mt-4 inline-flex rounded-xl bg-emerald-300 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-200">Ir para minha conta</a>
          </section>}
          <section aria-label="Situação do patrocínio mensal" className="rounded-2xl border border-cyan-300/25 bg-cyan-300/[.06] p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">Meu patrocínio mensal</h2>
                <p className="mt-1 text-sm text-slate-300">Acompanhe os 30 dias de validade e os 3 dias de tolerância para renovação.</p>
              </div>
              <span className={"rounded-full px-3 py-1 text-xs font-semibold " + (monthlyInGrace ? "bg-amber-300/15 text-amber-100" : latestMonthlySponsorship?.status === "approved" ? "bg-emerald-300/15 text-emerald-200" : "bg-white/10 text-slate-300")}>
                {monthlyInGrace ? "Em período de inadimplência" : latestMonthlySponsorship?.status === "approved" ? "Patrocínio ativo" : latestMonthlySponsorship ? "Encerrado" : "Sem mensalidade"}
              </span>
            </div>
            {latestMonthlySponsorship ? <>
              <p className="mt-4 text-2xl font-bold">{money(latestMonthlySponsorship.amountCents || 0)}</p>
              <p className="mt-1 text-sm text-slate-300">Última confirmação: {dateTime(latestMonthlySponsorship.confirmedAt)}</p>
              {monthlyExpiry && <p className="mt-2 text-sm text-slate-200">Validade regular até: <b>{dateTime(monthlyExpiry)}</b></p>}
              {monthlyGraceEnd && latestMonthlySponsorship.status === "approved" && <p className="mt-1 text-sm text-amber-100">Prazo final para renovar: <b>{dateTime(monthlyGraceEnd)}</b>. Após esse prazo, o anúncio será removido.</p>}
              {monthlyInGrace && <p className="mt-2 text-sm font-semibold text-amber-100">Seu período regular terminou. Renove agora para manter o anúncio ativo durante a tolerância.</p>}
              {latestMonthlySponsorship.status === "expired" && <p className="mt-2 text-sm text-slate-300">O prazo de renovação terminou e o patrocínio foi encerrado.</p>}
            </> : <p className="mt-4 text-sm text-slate-400">Quando você confirmar um patrocínio mensal, os prazos e a situação aparecerão aqui.</p>}
          </section>
          <section aria-label="Resumo dos patrocínios" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {historyCards.map(card => <button key={card.id} type="button" onClick={() => setHistoryFilter(card.id)} aria-pressed={historyFilter === card.id}
              className={"rounded-2xl border p-4 text-left transition " + (historyFilter === card.id ? "border-cyan-300/60 bg-cyan-300/10 ring-1 ring-cyan-300/20" : "border-white/10 bg-[#102033] hover:border-white/25")}>
              <span className="block text-sm text-slate-300">{card.label}</span>
              <span className="mt-2 block text-3xl font-bold tabular-nums">{card.count}</span>
              <span className="mt-1 block text-xs text-slate-500">{historyFilter === card.id ? "Filtro selecionado" : "Clique para filtrar"}</span>
            </button>)}
          </section>
          <section className="rounded-2xl border border-white/10 bg-[#102033] p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-xl font-semibold">Meu histórico de patrocínios</h2><p className="mt-1 text-sm text-slate-400">Pagamentos e contribuições vinculados à sua conta Órbita.</p></div>
              <button type="button" disabled={busy} onClick={loadHistory} className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm"><RefreshCw size={15}/> Atualizar</button>
            </div>
            <div className="mt-5 grid gap-3 rounded-xl border border-white/10 bg-black/15 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <label className="text-sm font-medium text-slate-300">Data inicial<input type="date" value={historyStartDate} max={historyEndDate || undefined} onChange={event => setHistoryStartDate(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-white/15 bg-[#081321] px-3 text-white"/></label>
              <label className="text-sm font-medium text-slate-300">Data final<input type="date" value={historyEndDate} min={historyStartDate || undefined} onChange={event => setHistoryEndDate(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-white/15 bg-[#081321] px-3 text-white"/></label>
              <button type="button" onClick={() => { setHistoryStartDate(defaultHistoryStart()); setHistoryEndDate(defaultHistoryEnd()); }} className="min-h-11 rounded-lg border border-white/15 px-4 text-sm font-semibold text-slate-200">Últimos 7 dias</button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
              <div><p className="text-sm text-slate-400">Total que você patrocinou à Órbita no período selecionado</p><p className="mt-1 text-3xl font-bold text-emerald-200">{money(periodSponsoredCents)}</p><p className="mt-1 text-xs text-slate-500">{periodPaidPayments.length} pagamento(s) confirmado(s) no período</p></div>
              <p className="text-xs text-slate-400">O total considera somente pagamentos confirmados, pela data da confirmação.</p>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">{historyCards.find(card => card.id === historyFilter)?.label || "Patrocínios"}</h3>
              <span className="text-xs text-slate-400">{visibleHistory.length} registro(s)</span>
            </div>
            {visibleHistory.length ? <div className="mt-4 space-y-3">{visibleHistory.map(item => <article key={item.paymentId} className="rounded-xl border border-white/10 bg-black/15 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-xl font-bold">{money(item.amountCents)}</p><p className="mt-1 text-xs text-slate-400">{item.sponsorshipType === "monthly" ? "Patrocínio mensal" : "Pagamento único"} · Criado em {dateTime(item.createdAt)}</p></div>
                <span className={"rounded-full px-3 py-1 text-xs font-semibold " + (item.billingStatus === "past_due" || item.status === "expired" ? "bg-amber-300/15 text-amber-100" : item.status === "approved" ? "bg-emerald-300/15 text-emerald-200" : "bg-white/10 text-slate-200")}>{item.billingStatus === "past_due" ? "Inadimplente · em tolerância" : statusLabel(item.status)}</span>
              </div>
              {item.sponsorDescription && <p className="mt-3 whitespace-pre-wrap text-sm text-slate-300">{item.sponsorDescription}</p>}
              {item.confirmedAt && <p className="mt-2 text-xs text-slate-400">Confirmado em {dateTime(item.confirmedAt)}</p>}
              {item.sponsorshipType === "monthly" && item.status === "approved" &&  (item.validUntil || item.expiresAt) && <p className="mt-1 text-xs text-cyan-200">Validade regular de 30 dias até {dateTime(item.validUntil || item.expiresAt)}. Se não renovar, há mais 3 dias de tolerância até {dateTime(item.gracePeriodEndsAt)}; depois disso o anúncio é removido. A renovação é feita com um novo Pix.</p>}
              {item.billingStatus === "past_due" && <p className="mt-1 text-xs text-amber-100">Período regular encerrado. O anúncio permanece durante a tolerância até {dateTime(item.gracePeriodEndsAt)}.</p>}{item.status === "expired" && <p className="mt-1 text-xs text-amber-100">Os 30 dias de validade e os 3 dias de tolerância terminaram. O patrocínio foi encerrado.</p>}
            </article>)}</div> : <p className="mt-6 rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-slate-400">{history.length ? "Nenhum registro nesta categoria." : "Ainda não há patrocínios registrados nesta conta."}</p>}
          </section>
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={openForm} className="rounded-xl bg-cyan-300 px-6 py-3 font-bold text-slate-950">Colaborar com mais</button>
            <button type="button" onClick={() => { if (window.history.length > 1) window.history.back(); else window.location.hash = "/home"; }} className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-6 py-3 font-semibold text-slate-200"><ArrowLeft size={16}/> Voltar à tela anterior</button>
          </div>
        </> : <>
          <section className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-300/10 px-4 py-2 text-xs font-semibold uppercase tracking-[.16em] text-cyan-200"><HeartHandshake size={16}/> Patrocínio Órbita</span>
            <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-5xl">Ajude a construir o futuro da Órbita.</h1>
            <p className="mt-4 text-lg leading-relaxed text-slate-300">Escolha quanto deseja contribuir e conte, se quiser, como podemos ajudar seu negócio com soluções de software ou consultoria.</p>
          </section>

          <section aria-label="Como se tornar patrocinador" className="rounded-2xl border border-cyan-300/25 bg-[#102033] p-6 sm:p-8">
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-xs font-bold uppercase tracking-[.18em] text-cyan-300">Como funciona</p>
              <h2 className="mt-2 text-2xl font-bold">Veja como divulgar sua empresa na Órbita</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">O patrocínio apoia a plataforma e, se você quiser, permite destacar a logo da sua empresa na vitrine da página inicial.</p>
            </div>
            <ol className="mt-6 grid gap-4 sm:grid-cols-2">
              <li className="rounded-xl border border-white/10 bg-[#0b1928] p-4"><span className="text-xs font-bold text-cyan-300">PASSO 1</span><h3 className="mt-1 font-semibold">Entre ou crie sua conta</h3><p className="mt-1 text-sm text-slate-400">O patrocínio fica associado ao seu usuário Órbita para você acompanhar os pagamentos.</p></li>
              <li className="rounded-xl border border-white/10 bg-[#0b1928] p-4"><span className="text-xs font-bold text-cyan-300">PASSO 2</span><h3 className="mt-1 font-semibold">Escolha como contribuir</h3><p className="mt-1 text-sm text-slate-400">Defina o valor e escolha pagamento único ou mensal. A modalidade mensal é renovada manualmente por Pix.</p></li>
              <li className="rounded-xl border border-white/10 bg-[#0b1928] p-4"><span className="text-xs font-bold text-cyan-300">PASSO 3</span><h3 className="mt-1 font-semibold">Pague com Pix</h3><p className="mt-1 text-sm text-slate-400">Gere o QR Code, pague pelo aplicativo do banco e aguarde a confirmação automática do Mercado Pago.</p></li>
              <li className="rounded-xl border border-white/10 bg-[#0b1928] p-4"><span className="text-xs font-bold text-cyan-300">PASSO 4</span><h3 className="mt-1 font-semibold">Ative a divulgação da sua empresa</h3><p className="mt-1 text-sm text-slate-400">Com o patrocínio ativo, acesse Empresas, edite o cadastro, adicione a logo e marque a opção de divulgar no carrossel da Órbita. A publicação é opcional e você pode desativá-la quando quiser.</p></li>
            </ol>
            <p className="mt-4 text-center text-xs leading-relaxed text-slate-400">Importante: contribuir não publica sua empresa automaticamente. Você decide se deseja participar da vitrine e qual empresa da sua conta será divulgada.</p>
          </section>

          {!authReady ? <p role="status" className="text-center text-slate-300">Verificando sua conta…</p> : !user ? (
            <section className="mx-auto max-w-2xl rounded-2xl border border-amber-300/30 bg-amber-300/10 p-6 text-center">
              <h2 className="text-xl font-semibold">Entre na sua conta para patrocinar</h2>
              <p className="mt-2 text-sm text-slate-300">Entre com sua conta existente ou crie uma nova. Depois do login, você poderá contribuir e acompanhar seu histórico de patrocínios.</p>
              <a href="/?orbitaAfterLogin=businesses#/login" target="_blank" rel="noreferrer" className="mt-5 inline-flex rounded-xl bg-cyan-300 px-5 py-3 font-bold text-slate-950">Entrar na Órbita em outra janela</a><p className="mt-3 text-xs text-slate-400">Esta página com as instruções continuará aberta. Após entrar, a nova janela abrirá diretamente o gerenciamento de empresas.</p>
            </section>
          ) : <>
            <section aria-label="Ambiente do Mercado Pago" className={"rounded-2xl border p-5 " + (paymentConfig.environment === "production" ? "border-amber-300/40 bg-amber-300/[.08]" : "border-cyan-300/25 bg-cyan-300/[.06]")}>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div><p className="text-sm font-semibold">Ambiente de pagamentos Mercado Pago</p><p className="mt-1 text-sm text-slate-300">{paymentConfig.loading ? "Consultando configuração segura…" : paymentConfig.environment === "production" ? "Produção: pagamentos movimentam dinheiro real." : paymentConfig.environment === "test" ? "Testes: utiliza as credenciais separadas de teste." : "Não foi possível consultar o ambiente."}</p><p className="mt-1 text-xs text-slate-400">{paymentConfig.canManage ? "Configuração administrativa." : "O ambiente é definido pela administração da Órbita."}</p></div>
                {paymentConfig.canManage ? <label className="flex min-w-48 flex-col gap-1 text-sm font-semibold">Ambiente ativo<select aria-label="Ambiente do Mercado Pago" disabled={busy || paymentConfig.loading} value={paymentConfig.environment || ""} onChange={event => changePaymentEnvironment(event.target.value)} className="min-h-11 rounded-lg border border-white/20 bg-[#081321] px-3 py-2 text-white"><option value="test">Testes</option><option value="production">Produção</option></select></label> : <span className="rounded-lg border border-white/15 px-4 py-3 text-sm font-bold">{paymentConfig.environment === "production" ? "PRODUÇÃO" : paymentConfig.environment === "test" ? "TESTES" : "INDISPONÍVEL"}</span>}
              </div>
            </section>

            <form onSubmit={generatePix} className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-cyan-300/25 bg-[#102033] p-6 sm:p-8">
              <div><h2 className="text-2xl font-semibold">Sua contribuição</h2><p className="mt-1 text-sm text-slate-400">Informe o valor que deseja patrocinar. O pagamento é feito via Pix.</p></div>
              <div className="space-y-3">
                <label htmlFor="sponsor-amount" className="block text-sm font-semibold text-slate-200">Valor da contribuição</label>
                <div className="group flex min-h-[76px] items-center gap-3 rounded-2xl border border-white/15 bg-[#0b1928] px-4 transition focus-within:border-emerald-400 focus-within:ring-2 focus-within:ring-emerald-400/20 sm:px-5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-400/10 text-sm font-bold text-emerald-300">R$</span>
                  <div className="min-w-0 flex-1">
                    <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">Valor em reais</span>
                    <input id="sponsor-amount" aria-label="Valor do patrocínio em reais" type="text" inputMode="numeric" autoComplete="off" required value={formatAmountField(amount)} onChange={event => setAmount(amountDigits(event.target.value))} className="!mt-0.5 !min-h-9 !w-full !border-0 !bg-transparent !p-0 text-2xl font-bold tracking-tight !text-white outline-none ring-0 placeholder:!text-slate-500 focus:!border-0 focus:!bg-transparent focus:outline-none focus:ring-0" style={{ backgroundColor: "transparent", color: "#ffffff", borderColor: "transparent", boxShadow: "none" }} />
                  </div>
                  <span className="hidden text-xs font-medium text-slate-500 sm:block">BRL</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-xs text-slate-400">Sugestões:</span>
                  {[1000, 2500, 5000, 10000].map(value => <button key={value} type="button" onClick={() => setAmount(String(value))} aria-pressed={Number(amount) === value} className={"rounded-full border px-3 py-1.5 text-xs font-semibold transition " + (Number(amount) === value ? "border-emerald-300/60 bg-emerald-300/15 text-emerald-200" : "border-white/15 bg-white/[.03] text-slate-300 hover:border-emerald-300/40 hover:text-emerald-200")}>{money(value)}</button>)}
                </div>
                <p className="text-xs text-slate-400">Mínimo R$ 1,00 · máximo R$ 1.000.000,00</p>
              </div>
              <fieldset><legend className="text-sm font-semibold">Como deseja contribuir?</legend><div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className={"cursor-pointer rounded-xl border p-4 " + (isMonthly ? "border-cyan-300/60 bg-cyan-300/10" : "border-white/15")}><input type="radio" name="sponsorshipType" value="monthly" checked={isMonthly} onChange={() => setSponsorshipType("monthly")} className="mr-2 accent-cyan-300"/> <b>Mensal</b><p className="mt-1 pl-6 text-xs text-slate-400">30 dias de validade após a confirmação + 3 dias de tolerância para renovar. A renovação é feita manualmente com um novo Pix.</p></label>
                <label className={"cursor-pointer rounded-xl border p-4 " + (!isMonthly ? "border-cyan-300/60 bg-cyan-300/10" : "border-white/15")}><input type="radio" name="sponsorshipType" value="one_time" checked={!isMonthly} onChange={() => setSponsorshipType("one_time")} className="mr-2 accent-cyan-300"/> <b>Pagamento único</b><p className="mt-1 pl-6 text-xs text-slate-400">Pagamento único, com 30 dias de divulgação após a confirmação.</p></label>
              </div></fieldset>
              <label className="block text-sm font-semibold">Como a Órbita pode ajudar você? <span className="font-normal text-slate-400">(opcional)</span><textarea value={sponsorDescription} onChange={event => setSponsorDescription(event.target.value)} maxLength={500} rows={4} placeholder="Conte sobre sua empresa, desafios, ideias de software ou consultoria que gostaria de receber..." className="mt-2 w-full rounded-xl border border-white/15 bg-[#081321] p-4 text-sm text-white placeholder:text-slate-500"/></label>
              <p className="text-xs leading-relaxed text-slate-400">O patrocínio mensal é pago por Pix e não realiza débito recorrente automaticamente. Após a confirmação, são 30 dias de validade e mais 3 dias de tolerância para renovar. Se não houver novo pagamento até o fim da tolerância, o patrocínio será encerrado e o anúncio removido.</p>
              <button type="submit" disabled={busy || paymentConfig.loading || !paymentConfig.environment || !user} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-50"><QrCode size={18}/> Gerar cobrança Pix</button>
            </form>

            <section className="rounded-2xl border border-white/10 bg-[#0d1b2a] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Seus patrocínios</h2><p className="mt-1 text-sm text-slate-400">Consulte as contribuições que já realizou.</p></div><button type="button" onClick={openHistory} className="rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold">Ver meu histórico</button></div>
            </section>
          </>}
        </>}

        {busy && <p role="status" className="rounded-xl border border-white/10 p-4 text-sm text-slate-300">Processando solicitação…</p>}
        {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-100">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-sm text-emerald-100">{notice}</p>}

        {payment && view === "form" && <section className="mx-auto max-w-2xl rounded-2xl border border-cyan-300/30 bg-[#102033] p-6 text-center sm:p-8">
          <h2 className="text-2xl font-semibold">Pague com Pix</h2>
          <p className="mt-2 text-slate-300">Valor: <b>{money(payment.amountCents || 0)}</b></p>
          <p className="mt-1 text-xs text-slate-400">{payment.sponsorshipType === "monthly" ? "Patrocínio mensal · 30 dias + 3 dias de tolerância" : "Pagamento único"}</p>
          {payment.qrCodeBase64 && <img className="mx-auto mt-5 h-64 w-64 rounded-xl bg-white p-3" src={"data:image/png;base64," + payment.qrCodeBase64} alt="QR Code Pix gerado pelo Mercado Pago"/>}
          <p className="mt-4 text-sm text-slate-300">Abra o aplicativo do banco, escolha pagar com Pix e leia o QR Code. Esta tela verificará a confirmação automaticamente.</p>
          {payment.qrCode && <div className="mt-5 break-all rounded-xl bg-black/25 p-4 text-left text-xs text-slate-200"><p className="mb-2 font-semibold">Pix copia e cola</p>{payment.qrCode}<button type="button" onClick={() => navigator.clipboard?.writeText(payment.qrCode)} className="mt-3 inline-flex items-center gap-2 font-semibold text-cyan-200"><Copy size={15}/> Copiar código Pix</button></div>}
          <p className="mt-4 text-sm text-cyan-200" role="status">Status: {statusLabel(payment.status)} · confirmação automática ativa</p>
          <button type="button" disabled={busy} onClick={() => checkPayment(false)} className="mt-4 rounded-xl border border-cyan-200/30 px-5 py-3 text-sm font-semibold text-cyan-100 disabled:opacity-50">Consultar agora</button>
          {payment.ticketUrl && <p className="mt-4"><a className="text-sm text-cyan-200 underline" href={payment.ticketUrl} target="_blank" rel="noreferrer">Abrir pagamento no Mercado Pago</a></p>}
        </section>}

        <section className="rounded-2xl border border-white/10 bg-[#0d1b2a] p-6 text-sm leading-relaxed text-slate-400">
          <button type="button" className="flex w-full items-center justify-between gap-3 text-left font-semibold text-slate-200" onClick={() => setSetupGuide(value => !value)} aria-expanded={setupGuide}><span>Configuração da integração Mercado Pago</span><span>{setupGuide ? "−" : "+"}</span></button>
          {setupGuide && <div className="mt-5 space-y-3"><p>Os pagamentos são processados pela API Orders do Mercado Pago. O Access Token e o segredo de assinatura permanecem no Firebase Secret Manager; nunca os coloque no frontend.</p><p>Webhook de Orders: <code>https://southamerica-east1-comercio-cloud.cloudfunctions.net/sponsorPaymentWebhook</code>. A confirmação depende de uma notificação assinada e da consulta da ordem no Mercado Pago.</p><p>O patrocínio mensal tem 30 dias de validade e 3 dias de tolerância para renovação manual por novo Pix. Não há débito automático nesta modalidade.</p></div>}
        </section>
        <div className="text-center"><a href="/#/home" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> Voltar ao site da Órbita</a></div>
      </main>
      <footer className="border-t border-white/10 px-5 py-7 text-center text-xs text-slate-500">Órbita · Programa de Patrocínio</footer>
    </div>
  );
}
