import { useCallback, useEffect, useState } from "react";
import { useClock } from "../application/useClock";
import { onAuthStateChanged } from "firebase/auth";
import { httpsCallable } from "firebase/functions";
import { ArrowLeft, BadgeCheck, Copy, HeartHandshake, QrCode, RefreshCw } from "lucide-react";
import { firebase } from "../infrastructure/firebase";
import { useTranslation } from "react-i18next";
import { LanguageSelector } from "../components/LanguageSelector";

const money = cents => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dateTime = (value, language) => value ? new Date(value).toLocaleString(language === "ja" ? "ja-JP" : language === "en" ? "en-US" : "pt-BR") : "—";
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
const statusLabel = (status, t) => ({
  approved: t("sponsorPage.statusConfirmed"),
  pending: t("sponsorPage.statusPending"),
  action_required: t("sponsorPage.statusPending"),
  processed: t("sponsorPage.statusProcessing"),
  creating: t("sponsorPage.statusPreparing"),
  expired: t("sponsorPage.statusExpired"),
  cancelled: t("sponsorPage.statusCancelled"),
  creation_failed: t("sponsorPage.statusFailed"),
}[status] || status || t("sponsorPage.statusProcessing"));

export function SponsorPage() {
  const { t, i18n } = useTranslation();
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
      if (active) setError(e.message || t("sponsorPage.notPossibleHistory"));
    });
    return () => { active = false; };
  }, [user, setHistory, setPaymentConfig, t]);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    try {
      const result = await readHistory();
      setHistory(result.data.payments || []);
    } catch (e) { setError(e.message || t("sponsorPage.notPossibleHistory")); }
  }, [user, setHistory, t]);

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
    if (environment === "production" && !window.confirm(t("sponsorPage.productionConfirm"))) return;
    if (environment === "test" && !window.confirm(t("sponsorPage.testConfirm"))) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await savePaymentEnvironment({ environment });
      setPaymentConfig(current => ({ ...current, environment: result.data.environment }));
      setPayment(null);
      setNotice(environment === "production" ? t("sponsorPage.productionEnabled") : t("sponsorPage.environmentTestEnabled"));
    } catch (e) { setError(e.message || t("sponsorPage.notPossibleEnvironment")); }
    finally { setBusy(false); }
  }

  async function generatePix(event) {
    event.preventDefault();
    const amountCents = Number(amount);
    const numericAmount = amountCents / 100;
    if (!Number.isFinite(numericAmount) || !Number.isSafeInteger(amountCents) || amountCents < 100 || amountCents > 100000000) {
      setError(t("sponsorPage.invalidAmount"));
      return;
    }
    setBusy(true); setError(""); setNotice(""); setPayment(null);
    try {
      const result = await createPix({ amountCents, sponsorshipType, sponsorDescription: sponsorDescription.trim() });
      setPayment(result.data);
      setNotice(t("sponsorPage.pixGenerated"));
    } catch (e) {
      setError(e.message || t("sponsorPage.notPossiblePix"));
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
        setNotice(t("sponsorPage.paymentConfirmed"));
        await loadHistory();
        setView("history");
        if (!window.location.hash.includes("/confirmado")) window.location.hash = "/patrocinador/confirmado";
      } else if (!silent) {
        setNotice(t("sponsorPage.paymentPending"));
      }
    } catch (e) {
      if (!silent) setError(e.message || t("sponsorPage.notPossibleStatus"));
    }
  }, [paymentId, loadHistory, t]);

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
        <nav className="mx-auto flex orbita-fluid flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <a href="/#/home" className="text-xl font-bold tracking-tight text-cyan-200">{t("sponsorPage.logo")}</a><LanguageSelector compact />
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <a href="/#/home" className="rounded-lg px-3 py-2 text-slate-300 hover:bg-white/5">{t("sponsorPage.know")}</a>
            <a href="/#/parceiros" className="rounded-lg px-3 py-2 text-slate-300 hover:bg-white/5">{t("sponsorPage.partnerProgram")}</a>
            {user ? <a href="/#/app" className="rounded-lg border border-white/15 px-3 py-2 text-slate-200 hover:bg-white/5">{t("sponsorPage.myAccount")}</a> : <a href="/?orbitaAfterLogin=businesses#/login" target="_blank" rel="noreferrer" className="rounded-lg border border-cyan-300/40 px-3 py-2 text-cyan-100 hover:bg-cyan-300/10">{t("sponsorPage.becomeSponsor")}</a>}
          </div>
        </nav>
      </header>

      <main className="mx-auto orbita-fluid space-y-8 px-5 py-10 sm:px-8 sm:py-14">
        {view === "history" ? <>
          <section className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-4 py-2 text-xs font-semibold uppercase tracking-[.16em] text-emerald-200">{payment?.status === "approved" ? <><BadgeCheck size={16}/> Pagamento reconhecido</> : t("sponsorPage.sponsorArea")}</span>
            <h1 className="mt-5 text-3xl font-bold sm:text-4xl">{payment?.status === "approved" ? t("sponsorPage.thankYou") : t("sponsorPage.mySponsorships")}</h1>
            <p className="mt-3 text-slate-300">{payment?.status === "approved" ? t("sponsorPage.paymentConfirmedText") : t("sponsorPage.linkedContributions")}</p>
          </section>
          {payment?.status === "approved" && <section className="mx-auto max-w-3xl rounded-2xl border border-emerald-300/30 bg-emerald-300/[.08] p-5 text-center">
            <p className="text-sm text-emerald-100">{t("sponsorPage.confirmedThisSession")}</p>
            <p className="mt-1 text-3xl font-bold">{money(payment.amountCents || 0)}</p>
            <p className="mt-1 text-sm text-slate-300">{payment.sponsorshipType === "monthly" ? t("sponsorPage.monthlyTerm") : t("sponsorPage.oneTimePublicity")}</p><p className="mt-4 text-sm leading-relaxed text-emerald-100">{t("sponsorPage.activationInstructions")}</p><a href="/#/app" className="mt-4 inline-flex rounded-xl bg-emerald-300 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-200">{t("sponsorPage.goAccount")}</a>
          </section>}
          <section aria-label={t("sponsorPage.monthlySituation")} className="rounded-2xl border border-cyan-300/25 bg-cyan-300/[.06] p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{t("sponsorPage.monthlyTitle")}</h2>
                <p className="mt-1 text-sm text-slate-300">{t("sponsorPage.monthlyIntro")}</p>
              </div>
              <span className={"rounded-full px-3 py-1 text-xs font-semibold " + (monthlyInGrace ? "bg-amber-300/15 text-amber-100" : latestMonthlySponsorship?.status === "approved" ? "bg-emerald-300/15 text-emerald-200" : "bg-white/10 text-slate-300")}>
                {monthlyInGrace ? t("sponsorPage.grace") : latestMonthlySponsorship?.status === "approved" ? t("sponsorPage.active") : latestMonthlySponsorship ? t("sponsorPage.ended") : t("sponsorPage.noMonthly")}
              </span>
            </div>
            {latestMonthlySponsorship ? <>
              <p className="mt-4 text-2xl font-bold">{money(latestMonthlySponsorship.amountCents || 0)}</p>
              <p className="mt-1 text-sm text-slate-300">{t("sponsorPage.lastConfirmed")} {dateTime(latestMonthlySponsorship.confirmedAt, i18n.language)}</p>
              {monthlyExpiry && <p className="mt-2 text-sm text-slate-200">{t("sponsorPage.regularUntil")} <b>{dateTime(monthlyExpiry, i18n.language)}</b></p>}
              {monthlyGraceEnd && latestMonthlySponsorship.status === "approved" && <p className="mt-1 text-sm text-amber-100">{t("sponsorPage.renewBy")} <b>{dateTime(monthlyGraceEnd, i18n.language)}</b>. {t("sponsorPage.expiredNotice")}</p>}
              {monthlyInGrace && <p className="mt-2 text-sm font-semibold text-amber-100">{t("sponsorPage.renewNow")}</p>}
              {latestMonthlySponsorship.status === "expired" && <p className="mt-2 text-sm text-slate-300">{t("sponsorPage.monthlyEnded")}</p>}
            </> : <p className="mt-4 text-sm text-slate-400">{t("sponsorPage.whenConfirmed")}</p>}
          </section>
          <section aria-label={t("sponsorPage.historySummary")} className="orbita-adaptive-grid grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {historyCards.map(card => <button key={card.id} type="button" onClick={() => setHistoryFilter(card.id)} aria-pressed={historyFilter === card.id}
              className={"rounded-2xl border p-4 text-left transition " + (historyFilter === card.id ? "border-cyan-300/60 bg-cyan-300/10 ring-1 ring-cyan-300/20" : "border-white/10 bg-[#102033] hover:border-white/25")}>
              <span className="block text-sm text-slate-300">{t("sponsorPage.historyFilter." + card.id)}</span>
              <span className="mt-2 block text-3xl font-bold tabular-nums">{card.count}</span>
              <span className="mt-1 block text-xs text-slate-500">{historyFilter === card.id ? t("sponsorPage.filterSelected") : t("sponsorPage.clickFilter")}</span>
            </button>)}
          </section>
          <section className="rounded-2xl border border-white/10 bg-[#102033] p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-xl font-semibold">{t("sponsorPage.historyTitle")}</h2><p className="mt-1 text-sm text-slate-400">{t("sponsorPage.historyDescription")}</p></div>
              <button type="button" disabled={busy} onClick={loadHistory} className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm"><RefreshCw size={15}/> Atualizar</button>
            </div>
            <div className="orbita-adaptive-grid mt-5 grid gap-3 rounded-xl border border-white/10 bg-black/15 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <label className="text-sm font-medium text-slate-300">{t("sponsorPage.startDate")}<input type="date" value={historyStartDate} max={historyEndDate || undefined} onChange={event => setHistoryStartDate(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-white/15 bg-[#081321] px-3 text-white"/></label>
              <label className="text-sm font-medium text-slate-300">{t("sponsorPage.endDate")}<input type="date" value={historyEndDate} min={historyStartDate || undefined} onChange={event => setHistoryEndDate(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-white/15 bg-[#081321] px-3 text-white"/></label>
              <button type="button" onClick={() => { setHistoryStartDate(defaultHistoryStart()); setHistoryEndDate(defaultHistoryEnd()); }} className="min-h-11 rounded-lg border border-white/15 px-4 text-sm font-semibold text-slate-200">{t("sponsorPage.last7")}</button>
            </div>
            <div className="orbita-adaptive-grid mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
              <div><p className="text-sm text-slate-400">{t("sponsorPage.periodTotal")}</p><p className="mt-1 text-3xl font-bold text-emerald-200">{money(periodSponsoredCents)}</p><p className="mt-1 text-xs text-slate-500">{periodPaidPayments.length} pagamento(s) confirmado(s) no período</p></div>
              <p className="text-xs text-slate-400">{t("sponsorPage.periodOnlyConfirmed")}</p>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">{historyCards.find(card => card.id === historyFilter)?.label || t("sponsorPage.historyHeading")}</h3>
              <span className="text-xs text-slate-400">{visibleHistory.length} registro(s)</span>
            </div>
            {visibleHistory.length ? <div className="mt-4 space-y-3">{visibleHistory.map(item => <article key={item.paymentId} className="rounded-xl border border-white/10 bg-black/15 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-xl font-bold">{money(item.amountCents)}</p><p className="mt-1 text-xs text-slate-400">{item.sponsorshipType === "monthly" ? t("sponsorPage.monthly") : t("sponsorPage.paidUnique")} · Criado em {dateTime(item.createdAt, i18n.language)}</p></div>
                <span className={"rounded-full px-3 py-1 text-xs font-semibold " + (item.billingStatus === "past_due" || item.status === "expired" ? "bg-amber-300/15 text-amber-100" : item.status === "approved" ? "bg-emerald-300/15 text-emerald-200" : "bg-white/10 text-slate-200")}>{item.billingStatus === "past_due" ? t("sponsorPage.pastDue") : statusLabel(item.status, t)}</span>
              </div>
              {item.sponsorDescription && <p className="mt-3 whitespace-pre-wrap text-sm text-slate-300">{item.sponsorDescription}</p>}
              {item.confirmedAt && <p className="mt-2 text-xs text-slate-400">{t("sponsorPage.confirmedAt")} {dateTime(item.confirmedAt, i18n.language)}</p>}
              {item.sponsorshipType === "monthly" && item.status === "approved" &&  (item.validUntil || item.expiresAt) && <p className="mt-1 text-xs text-cyan-200">{t("sponsorPage.monthlyRenewalDetails", { date: dateTime(item.validUntil || item.expiresAt, i18n.language), graceDate: dateTime(item.gracePeriodEndsAt, i18n.language) })}</p>}
              {item.billingStatus === "past_due" && <p className="mt-1 text-xs text-amber-100">Período regular encerrado. O anúncio permanece durante a tolerância até {dateTime(item.gracePeriodEndsAt)}.</p>}{item.status === "expired" && <p className="mt-1 text-xs text-amber-100">{t("sponsorPage.expiredDetails")}</p>}
            </article>)}</div> : <p className="mt-6 rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-slate-400">{history.length ? "Nenhum registro nesta categoria." : t("sponsorPage.emptyHistory")}</p>}
          </section>
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={openForm} className="rounded-xl bg-cyan-300 px-6 py-3 font-bold text-slate-950">{t("sponsorPage.more")}</button>
            <button type="button" onClick={() => { if (window.history.length > 1) window.history.back(); else window.location.hash = "/home"; }} className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-6 py-3 font-semibold text-slate-200"><ArrowLeft size={16}/> {t("sponsorPage.back")}</button>
          </div>
        </> : <>
          <section className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-300/10 px-4 py-2 text-xs font-semibold uppercase tracking-[.16em] text-cyan-200"><HeartHandshake size={16}/> {t("sponsorPage.sponsorship")}</span>
            <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-5xl">{t("sponsorPage.headline")}</h1>
            <p className="mt-4 text-lg leading-relaxed text-slate-300">{t("sponsorPage.lead")}</p>
          </section>

          <section aria-label="Como se tornar patrocinador" className="rounded-2xl border border-cyan-300/25 bg-[#102033] p-6 sm:p-8">
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-xs font-bold uppercase tracking-[.18em] text-cyan-300">{t("sponsorPage.how")}</p>
              <h2 className="mt-2 text-2xl font-bold">{t("sponsorPage.publicityTitle")}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{t("sponsorPage.publicityText")}</p>
            </div>
            <ol className="orbita-adaptive-grid mt-6 grid gap-4 sm:grid-cols-2">
              <li className="rounded-xl border border-white/10 bg-[#0b1928] p-4"><span className="text-xs font-bold text-cyan-300">{t("sponsorPage.step", { number: 1 })}</span><h3 className="mt-1 font-semibold">{t("sponsorPage.loginStep")}</h3><p className="mt-1 text-sm text-slate-400">{t("sponsorPage.loginStepText")}</p></li>
              <li className="rounded-xl border border-white/10 bg-[#0b1928] p-4"><span className="text-xs font-bold text-cyan-300">{t("sponsorPage.step", { number: 2 })}</span><h3 className="mt-1 font-semibold">{t("sponsorPage.contributeStep")}</h3><p className="mt-1 text-sm text-slate-400">{t("sponsorPage.contributeStepText")}</p></li>
              <li className="rounded-xl border border-white/10 bg-[#0b1928] p-4"><span className="text-xs font-bold text-cyan-300">{t("sponsorPage.step", { number: 3 })}</span><h3 className="mt-1 font-semibold">{t("sponsorPage.pixStep")}</h3><p className="mt-1 text-sm text-slate-400">{t("sponsorPage.pixStepText")}</p></li>
              <li className="rounded-xl border border-white/10 bg-[#0b1928] p-4"><span className="text-xs font-bold text-cyan-300">{t("sponsorPage.step", { number: 4 })}</span><h3 className="mt-1 font-semibold">{t("sponsorPage.publishStep")}</h3><p className="mt-1 text-sm text-slate-400">{t("sponsorPage.publishStepText")}</p></li>
            </ol>
            <p className="mt-4 text-center text-xs leading-relaxed text-slate-400">{t("sponsorPage.important")}</p>
          </section>

          {!authReady ? <p role="status" className="text-center text-slate-300">{t("sponsorPage.checkingAccount")}</p> : !user ? (
            <section className="mx-auto max-w-2xl rounded-2xl border border-amber-300/30 bg-amber-300/10 p-6 text-center">
              <h2 className="text-xl font-semibold">{t("sponsorPage.loginToSponsor")}</h2>
              <p className="mt-2 text-sm text-slate-300">{t("sponsorPage.loginText")}</p>
              <a href="/?orbitaAfterLogin=businesses#/login" target="_blank" rel="noreferrer" className="mt-5 inline-flex rounded-xl bg-cyan-300 px-5 py-3 font-bold text-slate-950">{t("sponsorPage.loginNewWindow")}</a><p className="mt-3 text-xs text-slate-400">{t("sponsorPage.loginWindowText")}</p>
            </section>
          ) : <>
            <section aria-label="Ambiente do Mercado Pago" className={"rounded-2xl border p-5 " + (paymentConfig.environment === "production" ? "border-amber-300/40 bg-amber-300/[.08]" : "border-cyan-300/25 bg-cyan-300/[.06]")}>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div><p className="text-sm font-semibold">{t("sponsorPage.paymentEnvironment")}</p><p className="mt-1 text-sm text-slate-300">{paymentConfig.loading ? t("sponsorPage.checkingConfig") : paymentConfig.environment === "production" ? t("sponsorPage.productionWarning") : paymentConfig.environment === "test" ? t("sponsorPage.testEnvironment") : t("sponsorPage.envError")}</p><p className="mt-1 text-xs text-slate-400">{paymentConfig.canManage ? t("sponsorPage.adminConfig") : t("sponsorPage.envManagedByAdmin")}</p></div>
                {paymentConfig.canManage ? <label className="flex min-w-48 flex-col gap-1 text-sm font-semibold">{t("sponsorPage.activeEnvironment")}<select aria-label="Ambiente do Mercado Pago" disabled={busy || paymentConfig.loading} value={paymentConfig.environment || ""} onChange={event => changePaymentEnvironment(event.target.value)} className="min-h-11 rounded-lg border border-white/20 bg-[#081321] px-3 py-2 text-white"><option value="test">{t("sponsorPage.test")}</option><option value="production">{t("sponsorPage.production")}</option></select></label> : <span className="rounded-lg border border-white/15 px-4 py-3 text-sm font-bold">{paymentConfig.environment === "production" ? t("sponsorPage.productionLabel") : paymentConfig.environment === "test" ? t("sponsorPage.test") : t("sponsorPage.unavailable")}</span>}
              </div>
            </section>

            <form onSubmit={generatePix} className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-cyan-300/25 bg-[#102033] p-6 sm:p-8">
              <div><h2 className="text-2xl font-semibold">{t("sponsorPage.contribution")}</h2><p className="mt-1 text-sm text-slate-400">{t("sponsorPage.contributionInstructions")}</p></div>
              <div className="space-y-3">
                <label htmlFor="sponsor-amount" className="block text-sm font-semibold text-slate-200">{t("sponsorPage.contributionAmount")}</label>
                <div className="group flex min-h-[76px] items-center gap-3 rounded-2xl border border-white/15 bg-[#0b1928] px-4 transition focus-within:border-emerald-400 focus-within:ring-2 focus-within:ring-emerald-400/20 sm:px-5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-400/10 text-sm font-bold text-emerald-300">R$</span>
                  <div className="min-w-0 flex-1">
                    <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">{t("sponsorPage.amountInReais")}</span>
                    <input id="sponsor-amount" aria-label={t("sponsorPage.contributionAmount")} type="text" inputMode="numeric" autoComplete="off" required value={formatAmountField(amount)} onChange={event => setAmount(amountDigits(event.target.value))} className="!mt-0.5 !min-h-9 !w-full !border-0 !bg-transparent !p-0 text-2xl font-bold tracking-tight !text-white outline-none ring-0 placeholder:!text-slate-500 focus:!border-0 focus:!bg-transparent focus:outline-none focus:ring-0" style={{ backgroundColor: "transparent", color: "#ffffff", borderColor: "transparent", boxShadow: "none" }} />
                  </div>
                  <span className="hidden text-xs font-medium text-slate-500 sm:block">BRL</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-xs text-slate-400">{t("sponsorPage.suggestions")}</span>
                  {[1000, 2500, 5000, 10000].map(value => <button key={value} type="button" onClick={() => setAmount(String(value))} aria-pressed={Number(amount) === value} className={"rounded-full border px-3 py-1.5 text-xs font-semibold transition " + (Number(amount) === value ? "border-emerald-300/60 bg-emerald-300/15 text-emerald-200" : "border-white/15 bg-white/[.03] text-slate-300 hover:border-emerald-300/40 hover:text-emerald-200")}>{money(value)}</button>)}
                </div>
                <p className="text-xs text-slate-400">{t("sponsorPage.minMax")}</p>
              </div>
              <fieldset><legend className="text-sm font-semibold">{t("sponsorPage.contributionMethod")}</legend><div className="orbita-adaptive-grid mt-3 grid gap-3 sm:grid-cols-2">
                <label className={"cursor-pointer rounded-xl border p-4 " + (isMonthly ? "border-cyan-300/60 bg-cyan-300/10" : "border-white/15")}><input type="radio" name="sponsorshipType" value="monthly" checked={isMonthly} onChange={() => setSponsorshipType("monthly")} className="mr-2 accent-cyan-300"/> <b>{t("sponsorPage.monthly")}</b><p className="mt-1 pl-6 text-xs text-slate-400">{t("sponsorPage.monthlyTermDescription")}</p></label>
                <label className={"cursor-pointer rounded-xl border p-4 " + (!isMonthly ? "border-cyan-300/60 bg-cyan-300/10" : "border-white/15")}><input type="radio" name="sponsorshipType" value="one_time" checked={!isMonthly} onChange={() => setSponsorshipType("one_time")} className="mr-2 accent-cyan-300"/> <b>{t("sponsorPage.oneTime")}</b><p className="mt-1 pl-6 text-xs text-slate-400">{t("sponsorPage.oneTimeDescription")}</p></label>
              </div></fieldset>
              <label className="block text-sm font-semibold">{t("sponsorPage.howCanHelp")} <span className="font-normal text-slate-400">(opcional)</span><textarea value={sponsorDescription} onChange={event => setSponsorDescription(event.target.value)} maxLength={500} rows={4} placeholder={t("sponsorPage.helpPlaceholder")} className="mt-2 w-full rounded-xl border border-white/15 bg-[#081321] p-4 text-sm text-white placeholder:text-slate-500"/></label>
              <p className="text-xs leading-relaxed text-slate-400">{t("sponsorPage.monthlyDisclosure")}</p>
              <button type="submit" disabled={busy || paymentConfig.loading || !paymentConfig.environment || !user} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-50"><QrCode size={18}/> {t("sponsorPage.generatePix")}</button>
            </form>

            <section className="rounded-2xl border border-white/10 bg-[#0d1b2a] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">{t("sponsorPage.yourSponsorships")}</h2><p className="mt-1 text-sm text-slate-400">{t("sponsorPage.contributionsInfo")}</p></div><button type="button" onClick={openHistory} className="rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold">{t("sponsorPage.viewHistory")}</button></div>
            </section>
          </>}
        </>}

        {busy && <p role="status" className="rounded-xl border border-white/10 p-4 text-sm text-slate-300">{t("sponsorPage.processing")}</p>}
        {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-100">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-sm text-emerald-100">{notice}</p>}

        {payment && view === "form" && <section className="mx-auto max-w-2xl rounded-2xl border border-cyan-300/30 bg-[#102033] p-6 text-center sm:p-8">
          <h2 className="text-2xl font-semibold">{t("sponsorPage.pixStep")}</h2>
          <p className="mt-2 text-slate-300">{t("sponsorPage.amountLabel")} <b>{money(payment.amountCents || 0)}</b></p>
          <p className="mt-1 text-xs text-slate-400">{payment.sponsorshipType === "monthly" ? t("sponsorPage.monthlyTerm") : t("sponsorPage.paidUnique")}</p>
          {payment.qrCodeBase64 && <img className="mx-auto mt-5 h-64 w-64 rounded-xl bg-white p-3" src={"data:image/png;base64," + payment.qrCodeBase64} alt={t("sponsorPage.qrAlt")}/>}
          <p className="mt-4 text-sm text-slate-300">{t("sponsorPage.bankInstructions")}</p>
          {payment.qrCode && <div className="mt-5 break-all rounded-xl bg-black/25 p-4 text-left text-xs text-slate-200"><p className="mb-2 font-semibold">{t("sponsorPage.copyPaste")}</p>{payment.qrCode}<button type="button" onClick={() => navigator.clipboard?.writeText(payment.qrCode)} className="mt-3 inline-flex items-center gap-2 font-semibold text-cyan-200"><Copy size={15}/> {t("sponsorPage.copyPix")}</button></div>}
          <p className="mt-4 text-sm text-cyan-200" role="status">{t("sponsorPage.statusLabel")}: {statusLabel(payment.status, t)} · {t("sponsorPage.autoConfirmationActive")}</p>
          <button type="button" disabled={busy} onClick={() => checkPayment(false)} className="mt-4 rounded-xl border border-cyan-200/30 px-5 py-3 text-sm font-semibold text-cyan-100 disabled:opacity-50">{t("sponsorPage.checkNow")}</button>
          {payment.ticketUrl && <p className="mt-4"><a className="text-sm text-cyan-200 underline" href={payment.ticketUrl} target="_blank" rel="noreferrer">{t("sponsorPage.openPayment")}</a></p>}
        </section>}

        <section className="rounded-2xl border border-white/10 bg-[#0d1b2a] p-6 text-sm leading-relaxed text-slate-400">
          <button type="button" className="flex w-full items-center justify-between gap-3 text-left font-semibold text-slate-200" onClick={() => setSetupGuide(value => !value)} aria-expanded={setupGuide}><span>{t("sponsorPage.integrationConfig")}</span><span>{setupGuide ? "−" : "+"}</span></button>
          {setupGuide && <div className="mt-5 space-y-3"><p>{t("sponsorPage.ordersInfo")}</p><p>{t("sponsorPage.webhookLabel")} <code>https://southamerica-east1-comercio-cloud.cloudfunctions.net/sponsorPaymentWebhook</code>. {t("sponsorPage.confirmationInfo")}</p><p>{t("sponsorPage.monthlyPixInfo")}</p></div>}
        </section>
        <div className="text-center"><a href="/#/home" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> {t("sponsorPage.backToSite")}</a></div>
      </main>
      <footer className="border-t border-white/10 px-5 py-7 text-center text-xs text-slate-500">{t("sponsorPage.footer")}</footer>
    </div>
  );
}
