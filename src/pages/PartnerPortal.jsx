import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { repository } from "../application/repository";
import { companyAppearance } from "../domain/companyAppearance";
import { useTheme } from "../application/useTheme";
import { HelpTour } from "../components/HelpTour";
import { OrbiAvatar } from "../components/OrbiAvatar";
import { NotificationPreferences } from "../components/NotificationPreferences";
import { DeveloperSetupGuide } from "../components/DeveloperSetupGuide";
import { DeveloperQualityTimeline } from "../components/DeveloperQualityTimeline";
import { LoadingSplash } from "../components/LoadingSplash";
import { AppVersion } from "../components/AppVersion";
import { LanguageSelector } from "../components/LanguageSelector";
import { QUOTE_DEPARTMENTS, createQuoteSelection } from "../domain/quoteCatalog";
import { QuoteSimulator } from "../components/QuoteSimulator";
import Auth from "./Auth";
import { Button } from "../components/ui";
import {
  LayoutDashboard, Users, Wallet, Link2, Palette, Package, Building2,
  Moon, Sun, Copy, ExternalLink, Sparkles, Globe, ShoppingBag,
  Warehouse, Home, LifeBuoy, CheckCircle2, Bell, Scissors, CalendarDays, Award, Code2, ArrowUp,
} from "lucide-react";

const ICON_BY_MODULE = { products: Package, sales: ShoppingBag, stock: Warehouse, customers: Users, suppliers: Building2, team: Users, finance: Wallet, reports: LayoutDashboard, website: Globe, menus: Globe, employee_vouchers: Wallet, property_management: Home, quality: CheckCircle2, services: Scissors, appointments: CalendarDays, loyalty: Award };
const DESCRIPTION_BY_MODULE = {
  products: "Cadastro, organização e apresentação do catálogo de produtos.",
  sales: "Registro e acompanhamento de vendas e pedidos.",
  stock: "Saldos, movimentações, compras e reposição.",
  customers: "Cadastro e relacionamento com clientes e contatos.",
  suppliers: "Cadastro e consulta de fornecedores.",
  team: "Equipe, convites e perfis de acesso.",
  finance: "Contas a pagar, receber e acompanhamento financeiro.",
  reports: "Indicadores, consultas e exportação de relatórios.",
  website: "Site institucional e presença digital.",
  menus: "Cardápios, vitrines e itens publicados.",
  employee_vouchers: "Cadastro e acompanhamento de vales de funcionários.",
  property_management: "Captação, carteira, venda e locação de imóveis.",
  quality: "Gestão da qualidade e processos baseada em ISO 9001:2015.",
  services: "Menu de cortes e serviços com valores próprios e combos.",
  appointments: "Agendamento opcional e fila de atendimento.",
  loyalty: "Cartão eletrônico de visitas, recompensas e resgates.",
};
const CATALOG = [
  ["overview", "Visão geral", "Indicadores e acompanhamento da operação.", LayoutDashboard],
  ...QUOTE_DEPARTMENTS.flatMap(department => department.modules.map(module =>
    [module.id, module.label, DESCRIPTION_BY_MODULE[module.id], ICON_BY_MODULE[module.id] || Package],
  )),
  ["support", "Acompanhamento Órbita", "Orientação e suporte na implantação.", LifeBuoy],
];
const DEFAULT_CATALOG = {
  headline:"Apresente uma nova forma de organizar sua empresa",
  description:"Conheça a Órbita: uma plataforma de gestão que reúne recursos de acordo com a realidade de cada negócio. Como sócio, posso ajudar você a encontrar um pacote adequado e acompanhar os primeiros passos.",
  items:["overview","products","sales","stock","customers","finance","website","support"],
  published:false,
  showPhone:false,
};
const money = cents => (cents / 100).toLocaleString("pt-BR", { style:"currency", currency:"BRL" });

export function PartnerPortal() {
  const { t } = useTranslation();
  const requestedProfile = new URLSearchParams(window.location.hash.split("?")[1] || "").get("perfil");
  const [page, setPage] = useState("overview");
  const [compactNavHidden, setCompactNavHidden] = useState(false);
  const [report, setReport] = useState(null);
  const [reportError, setReportError] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [appearance, setAppearance] = useState({backgroundColor:"#0f172a",accentColor:"#60a5fa"});
  const [draftAppearance, setDraftAppearance] = useState(appearance);
  const [catalog, setCatalog] = useState(DEFAULT_CATALOG);
  const [draftCatalog, setDraftCatalog] = useState(DEFAULT_CATALOG);
  const [selectedIndustry, setSelectedIndustry] = useState("distributor");
  const [quoteSelection, setQuoteSelection] = useState(() => createQuoteSelection("distributor"));
  const [user, setUser] = useState(undefined);
  const userUid = user?.uid;
  const [profileLoading, setProfileLoading] = useState(true);
  const [hasClientWorkspace, setHasClientWorkspace] = useState(false);
  const [clientProfileStatus, setClientProfileStatus] = useState("loading");
  const [code, setCode] = useState("");
  const [contact, setContact] = useState({name:"",phone:""});
  const [payout, setPayout] = useState({pixKeyType:"cpf",pixKey:"",pixKeyMasked:"",verificationStatus:"not-provided"});
  const [notice,setNotice] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const {theme,toggleTheme} = useTheme();
  const [fontScale,setFontScale] = useState(() => Math.max(100,Math.min(150,Number(localStorage.getItem("orbita-partner-font-scale")) || 100)));
  const [contrast,setContrast] = useState(() => localStorage.getItem("orbita-partner-contrast") || "standard");
  const [orbitOpen,setOrbitOpen] = useState(() => localStorage.getItem("orbita-partner-orbit-dismissed") !== "true");
  const [devProfile, setDevProfile] = useState({ status: "not_requested", githubUsername: "", branchName: "" });
  const [devUsername, setDevUsername] = useState("");
  const [devLoading, setDevLoading] = useState(false);
  const [devBusy, setDevBusy] = useState(false);
  const [collaboration, setCollaboration] = useState(() => ({profiles:{commercial:requestedProfile !== "desenvolvedor",developer:requestedProfile === "desenvolvedor"},contribution:{wantsFinancialContribution:true,model:"orbita_standard",annualBonusEligible:true}}));
  const [collaborationBusy, setCollaborationBusy] = useState(false);
  const emulatorGithubLink = import.meta.env.MODE === "emulator" || import.meta.env.VITE_USE_EMULATORS === "true";

  useEffect(() => {
    const updateCompactNav = () => setCompactNavHidden(window.scrollY > 120);
    updateCompactNav();
    window.addEventListener("scroll", updateCompactNav, { passive: true });
    return () => window.removeEventListener("scroll", updateCompactNav);
  }, []);
  useEffect(() => repository.observe((nextUser) => {
    setUser(nextUser);
    setProfileLoading(Boolean(nextUser));
    setClientProfileStatus(nextUser ? "loading" : "ready");
  }), []);
  useEffect(() => {
    document.documentElement.style.fontSize = (16 * fontScale / 100) + "px";
    localStorage.setItem("orbita-partner-font-scale",String(fontScale));
  },[fontScale]);
  useEffect(() => {
    if (contrast === "standard") delete document.documentElement.dataset.colorVision;
    else document.documentElement.dataset.colorVision = contrast;
    localStorage.setItem("orbita-partner-contrast",contrast);
    return () => { delete document.documentElement.dataset.colorVision; };
  },[contrast]);
  useEffect(() => {
    setCode(""); setContact({name:"",phone:""}); setNotice(""); setError("");
    if (!userUid) { setProfileLoading(false); setHasClientWorkspace(false); setClientProfileStatus("ready"); return; }
    let active = true;
    setBusy(true); setProfileLoading(true);
    httpsCallable(firebase.functions,"partnerEnrollment")({action:"lookup"})
      .then(({data}) => {
        if (!active) return;
        if (!data.enrolled) return;
        const savedAppearance = data.appearance || {};
        const nextAppearance = {
          ...savedAppearance,
          backgroundColor: savedAppearance.backgroundColor === "#f3f6f5" || !savedAppearance.backgroundColor ? "#0f172a" : savedAppearance.backgroundColor,
          accentColor: savedAppearance.accentColor === "#087f68" || !savedAppearance.accentColor ? "#60a5fa" : savedAppearance.accentColor,
        };
        let localCatalog = null;
        try { localCatalog = localStorage.getItem("orbita-partner-catalog:" + data.code); } catch { /* Best-effort local operation; continue with the safe fallback. */ }
        const nextCatalog = data.catalog || (localCatalog ? JSON.parse(localCatalog) : DEFAULT_CATALOG);
        setAppearance(nextAppearance); setDraftAppearance(nextAppearance);
        setCatalog(nextCatalog); setDraftCatalog(nextCatalog);
        setCode(data.code); setContact(data.contact || {name:"",phone:""});
        setPayout({pixKeyType:data.payout?.pixKeyType || "cpf",pixKey:"",pixKeyMasked:data.payout?.pixKeyMasked || "",verificationStatus:data.payout?.verificationStatus || "not-provided"});
        setCollaboration({profiles:data.profiles || {commercial:true,developer:false},contribution:data.contribution || {wantsFinancialContribution:true,model:"orbita_standard",annualBonusEligible:true}});
      })
      .catch(e => { if(active) setError(e.message); })
      .finally(() => { if(active) { setBusy(false); setProfileLoading(false); } });
    return () => { active = false; };
  },[userUid]);
  useEffect(() => {
    if (!userUid) { setHasClientWorkspace(false); setClientProfileStatus("ready"); return; }
    let active = true;
    setClientProfileStatus("loading");
    repository.memberships()
      .then((memberships) => {
        if (active) {
          setHasClientWorkspace(memberships.length > 0);
          setClientProfileStatus("ready");
        }
      })
      .catch(() => { if (active) setClientProfileStatus("unavailable"); });
    return () => { active = false; };
  }, [userUid]);
  useEffect(() => {
    setReport(null); setReportError("");
    if (!userUid || !code) return;
    let active = true;
    httpsCallable(firebase.functions,"partnerReport")({})
      .then(({data}) => { if(active) setReport(data); })
      .catch(e => { if(active) setReportError(e.message); });
    return () => { active = false; };
  },[userUid,code]);

  async function enroll(update=false) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await httpsCallable(firebase.functions,"partnerEnrollment")({contact,profiles:collaboration.profiles,contribution:collaboration.contribution});
      setContact(response.data.contact || {name:"",phone:""}); setCode(response.data.code);
      setNotice(update ? "Dados de contato atualizados." : "Cadastro de sócio concluído.");
    } catch(e) { setError(e.message); } finally { setBusy(false); }
  }
  async function saveAppearance(event) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      await httpsCallable(firebase.functions,"partnerEnrollment")({action:"appearance",appearance:draftAppearance});
      setAppearance(draftAppearance); setNotice("Aparência do painel salva.");
    } catch(e) { setError(e.message); } finally { setBusy(false); }
  }
  async function saveCatalog(event) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      if (import.meta.env.DEV) {
        const localCatalog = {...draftCatalog, items:[...draftCatalog.items]};
        localStorage.setItem("orbita-partner-catalog:" + code, JSON.stringify({...localCatalog, name:contact.name, phone:localCatalog.showPhone ? contact.phone : ""}));
        setCatalog(localCatalog); setDraftCatalog(localCatalog);
        setNotice("Catálogo salvo somente neste navegador para teste local. A publicação definitiva será persistida no servidor após a implantação das Functions.");
      } else {
        const {data} = await httpsCallable(firebase.functions,"partnerEnrollment")({action:"catalog",catalog:draftCatalog});
        setCatalog(data.catalog); setDraftCatalog(data.catalog);
        setNotice(data.catalog.published ? "Catálogo publicado. Seu link já pode ser compartilhado." : "Catálogo salvo como rascunho.");
      }
    } catch(e) { setError(e.message); } finally { setBusy(false); }
  }
  function toggleQuoteModule(moduleId, included) {
    const module = QUOTE_DEPARTMENTS.flatMap(department => department.modules).find(item => item.id === moduleId);
    if (!module) return;
    setQuoteSelection(current => ({ ...current, [moduleId]: {
      ...current[moduleId], included,
      pages: Object.fromEntries(module.pages.map(page => [page.id, {
        ...current[moduleId]?.pages?.[page.id],
        included: included ? true : current[moduleId]?.pages?.[page.id]?.included === true,
        items: current[moduleId]?.pages?.[page.id]?.items || Object.fromEntries(page.items.map(item => [item.id, item.required || item.selected])),
      }])),
    }}));
  }
  async function savePayout(event) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const {data} = await httpsCallable(firebase.functions,"partnerEnrollment")({action:"payout",payout:{pixKeyType:payout.pixKeyType,pixKey:payout.pixKey}});
      setPayout({...payout,pixKey:"",pixKeyMasked:data.payout.pixKeyMasked,verificationStatus:data.payout.verificationStatus});
      setNotice("Chave Pix registrada com proteção criptográfica. A validação e a conexão Mercado Pago são etapas separadas.");
    } catch(e) { setError(e.message); } finally { setBusy(false); }
  }

  const refreshDeveloperProfile = useCallback(async () => {
    if (!userUid || !code) return;
    setDevLoading(true);
    try {
      const { data } = await httpsCallable(firebase.functions, "developerContributions")({ action: "status" });
      const next = data?.profile || { status: "not_requested", githubUsername: "", branchName: "" };
      setDevProfile(next);
      setDevUsername(next.githubUsername || "");
      const hashParts = window.location.hash.split("?");
      const oauthStatus = new URLSearchParams(hashParts[1] || "").get("github_oauth");
      if (oauthStatus) {
        if (oauthStatus === "connected") setNotice("Conta GitHub vinculada e verificada.");
        else if (oauthStatus === "cancelled") setNotice("A autorização do GitHub foi cancelada.");
        else setError("Não foi possível concluir o vínculo com o GitHub. Tente novamente.");
        window.history.replaceState(null, "", window.location.pathname + window.location.search + hashParts[0]);
      }
    } catch (cause) {
      setError(cause.message || "Não foi possível consultar seu perfil DEV.");
    } finally {
      setDevLoading(false);
    }
  }, [userUid, code]);
  useEffect(() => { void refreshDeveloperProfile(); }, [refreshDeveloperProfile]);
  async function connectDeveloperGithub() {
    setDevBusy(true); setError(""); setNotice("");
    try {
      const { data } = await httpsCallable(firebase.functions, "developerContributions")({
        action: "connectLocal", githubUsername: devUsername.trim(),
      });
      setDevProfile(current => ({ ...current, ...(data.profile || {}) }));
      setNotice("Conta GitHub de teste vinculada ao emulador.");
    } catch (cause) { setError(cause.message || "Não foi possível vincular a conta GitHub."); }
    finally { setDevBusy(false); }
  }
  async function startDeveloperGithubOAuth() {
    setDevBusy(true); setError(""); setNotice("");
    try {
      const { data } = await httpsCallable(firebase.functions, "githubDeveloperOAuthStart")({});
      if (!data?.authorizationUrl) throw new Error("O GitHub não retornou o endereço de autorização.");
      window.location.assign(data.authorizationUrl);
    } catch (cause) {
      setError(cause.message || "Não foi possível iniciar o vínculo com o GitHub.");
      setDevBusy(false);
    }
  }
  async function requestDeveloperAccess() {
    setDevBusy(true); setError(""); setNotice("");
    try {
      const { data } = await httpsCallable(firebase.functions, "developerContributions")({ action: "request" });
      setDevProfile(current => ({ ...current, status: data.status || "pending" }));
      setNotice("Solicitação enviada. O perfil ficará pendente até a aprovação da administração Órbita.");
    } catch (cause) { setError(cause.message || "Não foi possível solicitar acesso DEV."); }
    finally { setDevBusy(false); }
  }
  async function deactivateDeveloperAccess() {
    if (!window.confirm("Desativar seu perfil de desenvolvedor Órbita?")) return;
    setDevBusy(true); setError(""); setNotice("");
    try {
      const { data } = await httpsCallable(firebase.functions, "developerContributions")({ action: "deactivate" });
      setDevProfile(current => ({ ...current, status: data.status || "inactive", branchName: "" }));
      setNotice("Perfil DEV desativado. Você não aparecerá mais na lista de desenvolvedores ativos.");
    } catch (cause) { setError(cause.message || "Não foi possível desativar o perfil DEV."); }
    finally { setDevBusy(false); }
  }

  const [sellerProfile, setSellerProfile] = useState({enabled:false,displayName:"",bio:"",whatsappEnabled:false,inAppEnabled:true,pushEnabled:false});
  const [salesTerms, setSalesTerms] = useState({model:"orbita_standard",majoritaryRole:"developer",developerPercent:50,sellerPercent:0,bonusReservePercent:20,operationPercent:30,customerPaysUsageCosts:false});
  const [salesInbox, setSalesInbox] = useState([]);
  const [salesMessages, setSalesMessages] = useState({});
  const [salesReply, setSalesReply] = useState({});
  const [salesOffer, setSalesOffer] = useState({});
  const [salesLoading, setSalesLoading] = useState(false);
  const marketplace = useCallback(action => httpsCallable(firebase.functions,"partnerMarketplace")(action), []);
  const loadSalesWorkspace = useCallback(async () => {
    setSalesLoading(true);
    setError("");
    try {
      const { data: profileData } = await marketplace({action:"profile"});
      const seller = profileData?.seller || {};
      setSellerProfile(current=>({...current,...seller}));
      setSalesTerms(current=>({...current,...profileData?.terms}));
      if (seller.enabled !== true || seller.inAppEnabled !== true) {
        setSalesInbox([]);
        return;
      }
      const { data: inboxData } = await marketplace({action:"inbox"});
      setSalesInbox(inboxData?.conversations || []);
    } catch(e) { setError(e.message||"Não foi possível carregar a área de vendas."); }
    finally { setSalesLoading(false); }
  }, [marketplace]);
  async function saveSellerProfile(event) {
    event.preventDefault();setBusy(true);setError("");setNotice("");
    try { const {data}=await marketplace({action:"configure-seller",seller:sellerProfile});setSellerProfile({...sellerProfile,...data.seller});setNotice("Perfil de vendedor salvo."); }
    catch(e) { setError(e.message||"Não foi possível salvar o perfil de vendedor."); }
    finally { setBusy(false); }
  }
  async function saveSalesTerms(event) {
    event.preventDefault();setBusy(true);setError("");setNotice("");
    try { const {data}=await marketplace({action:"configure-terms",terms:salesTerms});setSalesTerms({...salesTerms,...data.terms});setNotice("Composição comercial salva."); }
    catch(e) { setError(e.message||"Não foi possível salvar a composição."); }
    finally { setBusy(false); }
  }
  async function openSalesConversation(conversationId) {
    try {
      const {data}=await marketplace({action:"messages",conversationId});
      setSalesMessages(current=>({...current,[conversationId]:data.messages||[]}));
      await marketplace({action:"mark-read",conversationId});
      setSalesInbox(current=>current.map(item=>item.id===conversationId?{...item,unreadBySeller:false}:item));
    } catch(e) { setError(e.message||"Não foi possível abrir as mensagens."); }
  }
  async function sendSalesReply(conversationId) {
    const message=salesReply[conversationId]||"";
    if(!message.trim()) return;
    try {
      await marketplace({action:"reply",conversationId,message,offerMonthlyCents:salesOffer[conversationId]!==undefined&&salesOffer[conversationId]!==""?Math.round(Number(salesOffer[conversationId])*100):undefined});
      setSalesReply(current=>({...current,[conversationId]:""}));
      await openSalesConversation(conversationId);
      setNotice("Resposta registrada na conversa.");
    } catch(e) { setError(e.message||"Não foi possível responder."); }
  }
  useEffect(()=>{if(page==="sales"&&code) loadSalesWorkspace();},[page,code,loadSalesWorkspace]);
  async function saveCollaboration(event) {
    event.preventDefault(); setCollaborationBusy(true); setError(""); setNotice("");
    try {
      const {data} = await httpsCallable(firebase.functions,"partnerEnrollment")({action:"collaboration",profiles:collaboration.profiles,contribution:collaboration.contribution});
      setCollaboration({profiles:data.profiles,contribution:data.contribution});
      setNotice("Perfis e opção de contribuição atualizados.");
    } catch(e) { setError(e.message || "Não foi possível salvar suas opções de colaboração."); }
    finally { setCollaborationBusy(false); }
  }


  if (user === undefined) return <LoadingSplash message="Carregando área de sócio…" />;
  if (!user) return <Auth partner initialRegister defaultRole={requestedProfile === "desenvolvedor" ? "developer" : "commercial"} onPartnerEnrolled={({code,contact:savedContact}) => {setCode(code);setContact(savedContact || {name:"",phone:""});}} />;
  if (profileLoading) return <LoadingSplash message="Carregando área de sócio…" />;
  const activeStores = report?.referrals.filter(r => r.status === "active").length || 0;
  const referrals = report?.referrals.filter(r => (!from || r.createdAt?.slice(0,10) >= from) && (!to || r.createdAt?.slice(0,10) <= to)) || [];
  const invalidRange = from && to && from > to;
  const catalogUrl = code ? new URL("/#/parceiros/catalogo/" + code,window.location.origin).href : "";
  const whatsapp = contact.phone ? "https://wa.me/" + contact.phone.replace(/\D/g,"") + "?text=" + encodeURIComponent("Olá! Gostaria de conversar sobre uma solução Órbita.") : "";

  const pages = [
    ["overview","partner.nav.overview",LayoutDashboard],
    ["referrals","partner.nav.referrals",Users],
    ["modules","partner.nav.modules",Package],
    ["catalog","partner.nav.catalog",Globe],
    ["package","partner.nav.package",Wallet],
    ["alerts","partner.nav.alerts",Bell],
    ["earnings","partner.nav.earnings",Wallet],
    ["contact","partner.nav.contact",Link2],
    ["payout","partner.nav.payout",Wallet],
    ["appearance","partner.nav.appearance",Palette],
    ["developer","partner.nav.developer",Code2],
    ["collaboration","partner.nav.collaboration",Users],
    ["sales","partner.nav.sales",ShoppingBag],
  ];
  const nav = (compact=false) => <nav aria-label="Navegação do sócio" className={compact ? "flex w-full flex-wrap gap-1 px-3 pb-3" : "grid gap-1"}>
    {pages.map(([id,label,Icon]) => <button key={id} type="button" aria-current={page===id ? "page" : undefined} onClick={() => {setPage(id);setNotice("");setError("");}} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition ${page===id ? "bg-emerald-700 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"} ${compact ? "max-w-full whitespace-normal" : ""}`}><Icon size={18}/>{t(label)}</button>)}
  </nav>;
  const title = code ? t(pages.find(([id]) => id===page)?.[1] || "partner.overviewTitle") : t("partner.completeRegistration");
  const appearanceStyle = companyAppearance(appearance.backgroundColor,appearance.accentColor);
  const shellStyle = theme === "dark" ? appearanceStyle : {
    fontFamily: appearanceStyle.fontFamily,
    backgroundColor: "#f3f6f5",
    color: "#142b2a",
    "--mist": "243 246 245",
    "--surface": "255 255 255",
    "--ink": "20 43 42",
    "--brand": appearanceStyle["--brand"] || "20 125 100",
    colorScheme: "light",
  };
  const inputClass = theme === "dark"
    ? "mt-1 block w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-400 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/40"
    : "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/30";
  const panel = `rounded-2xl border p-5 shadow-sm sm:p-6 ${theme === "dark" ? "border-slate-800 bg-slate-900 text-slate-100" : "border-slate-200 bg-white text-slate-900"}`;

  return <div className="min-h-screen" data-company-theme="true" style={shellStyle}>
    <header className={`sticky top-0 z-30 border-b backdrop-blur ${theme === "dark" ? "border-slate-800 bg-slate-950/95 text-slate-100" : "border-slate-200 bg-white/95 text-slate-900"}`}>
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <a href="/#/parceiros/portal" className="flex min-w-0 items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-800 text-xl font-bold text-white">◉</span><span className="min-w-0"><b className="block text-lg leading-tight tracking-tight">Órbita</b><span className="block text-xs text-slate-500 dark:text-slate-400">{t("partner.center")}</span></span></a>
        <div className="flex flex-wrap items-center justify-end gap-2"><a href="/#/app" className="rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-2 text-xs font-bold text-cyan-900 hover:bg-cyan-100 dark:border-cyan-900 dark:bg-cyan-950 dark:text-cyan-100 dark:hover:bg-cyan-900">{clientProfileStatus === "loading" ? "Verificando perfil cliente…" : clientProfileStatus === "unavailable" ? "Abrir área de cliente" : hasClientWorkspace ? t("partner.goClient") : t("partner.startClient")}</a><span className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-bold text-violet-800 dark:border-violet-900 dark:bg-violet-950 dark:text-violet-200"><Building2 size={14}/> {t("partner.profile")}</span><LanguageSelector compact /><button type="button" onClick={toggleTheme} aria-label={theme==="dark" ? "Ativar tema claro" : "Ativar tema escuro"} className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">{theme==="dark" ? <Sun size={18}/> : <Moon size={18}/>}</button><button type="button" onClick={() => repository.logout()} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">{t("partner.signOut")}</button></div>
      </div>
      <div className={`border-t lg:hidden ${theme === "dark" ? "border-slate-800" : "border-slate-200"}`}>{code && !compactNavHidden && nav(true)}{code && compactNavHidden && <div className="flex justify-end px-4 py-2"><button type="button" onClick={() => window.scrollTo({top:0,behavior:"smooth"})} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"><ArrowUp size={15}/>{t("partner.backToMenu")}</button></div>}</div>
    </header>
    <div className={`mx-auto max-w-[1600px] ${code ? "grid lg:grid-cols-[270px_minmax(0,1fr)]" : ""}`}>
      {code && <aside className={`hidden min-h-[calc(100vh-65px)] border-r p-5 lg:flex lg:flex-col ${theme === "dark" ? "border-slate-800 bg-slate-900 text-slate-100" : "border-slate-200 bg-white text-slate-900"}`}>
        <div className="mb-5 rounded-2xl border border-slate-300 p-4 dark:border-slate-700" style={appearanceStyle}><p className="text-xs font-semibold uppercase tracking-wider">{t("partner.program")}</p><p className="mt-2 text-lg font-semibold">{t("partner.center")}</p><p className="mt-1 text-xs leading-5">{t("partner.subtitle")}</p></div>
        {code && nav()}
        <div className="mt-auto border-t border-slate-200 pt-4 dark:border-slate-700"><p className="truncate px-2 text-xs text-slate-500 dark:text-slate-400">{user.email}</p><button type="button" onClick={() => repository.logout()} className="mt-3 w-full rounded-xl px-3 py-2 text-left text-sm font-semibold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950">{t("partner.signOut")}</button><p className="mt-3 px-2 text-xs text-slate-500 dark:text-slate-400"><AppVersion /></p></div>
      </aside>}
      <main className="min-w-0 p-4 sm:p-6 lg:p-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3" data-help-title>
          <div><p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-700 dark:text-emerald-300">{t("partner.program")}</p><h1 className="mt-2 text-3xl font-bold tracking-tight">{title}</h1><p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{contact.name ? "Olá, " + contact.name + ". " : ""}{t("partner.subtitle")}</p></div>
          <span className="rounded-full border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-bold text-violet-800 dark:border-violet-900 dark:bg-violet-950 dark:text-violet-200">{t("partner.profile")}</span>
        </div>
        {(notice || error) && <div className={`mb-5 rounded-xl border p-4 text-sm ${error ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200" : "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"}`} role={error ? "alert" : "status"}>{error || notice}</div>}
        {!code && <section className={panel}><h2 className="text-xl font-semibold">{t("partner.registrationTitle")}</h2><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{t("partner.registrationText")}</p><form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={event => {event.preventDefault();enroll(false);}}><label className="text-sm font-medium">{t("partner.publicName")}<input className={inputClass} name="publicName" autoComplete="name" required maxLength={80} value={contact.name} onChange={e=>setContact({...contact,name:e.target.value})}/></label><label className="text-sm font-medium">{t("partner.phone")}<input className={inputClass} name="phone" autoComplete="tel" type="tel" required placeholder="27999999999" value={contact.phone} onChange={e=>setContact({...contact,phone:e.target.value.replace(/[^0-9+]/g,"")})}/></label><fieldset className="sm:col-span-2 flex flex-wrap gap-4"><legend className="mb-2 text-sm font-semibold">{t("partner.collaborationProfiles")}</legend><label className="flex gap-2 text-sm"><input type="checkbox" checked={collaboration.profiles.commercial} onChange={e=>setCollaboration(current=>({...current,profiles:{...current.profiles,commercial:e.target.checked}}))}/>{t("partner.commercialRepresentative")}</label><label className="flex gap-2 text-sm"><input type="checkbox" checked={collaboration.profiles.developer} onChange={e=>setCollaboration(current=>({...current,profiles:{...current.profiles,developer:e.target.checked}}))}/>{t("partner.developerContributor")}</label></fieldset><label className="sm:col-span-2 flex items-start gap-2 text-sm"><input type="checkbox" checked={collaboration.contribution.wantsFinancialContribution} onChange={e=>setCollaboration(current=>({...current,contribution:{...current.contribution,wantsFinancialContribution:e.target.checked,model:e.target.checked?"orbita_standard":"independent",annualBonusEligible:e.target.checked}}))}/><span>Quero contribuir financeiramente com a Órbita (recomendado). Marcado por padrão para manter elegibilidade ao modelo de sociedade, às comissões padrão e à bonificação anual de 20% conforme regras. Se desmarcar, custos de consumo ainda poderão ser cobrados.</span></label><div className="sm:col-span-2"><Button disabled={busy || (!collaboration.profiles.commercial && !collaboration.profiles.developer)}>{busy ? t("partner.saving") : t("partner.completeRegistration")}</Button></div></form></section>}
        {code && <div data-help-workspace className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-950 dark:border-violet-900 dark:bg-violet-950/60 dark:text-violet-100"><span className="font-semibold">{t("partner.workspaceNotice")}</span><span className="text-xs">{t("partner.demoNotice")}</span></div>}
        {code && orbitOpen && <section className="mb-6 rounded-2xl border border-cyan-200 bg-gradient-to-br from-cyan-50 to-white p-5 dark:border-cyan-900 dark:from-cyan-950/60 dark:to-slate-900"><div className="flex items-start gap-4"><div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-cyan-800 p-1"><OrbiAvatar/></div><div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase tracking-widest text-cyan-800 dark:text-cyan-300">{t("partner.guideEyebrow")}</p><h2 className="mt-1 text-xl font-semibold">{t("partner.guideTitle")}</h2><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{t("partner.guideText")}</p></div><button type="button" onClick={()=>{setOrbitOpen(false);localStorage.setItem("orbita-partner-orbit-dismissed","true");}} aria-label="Fechar apresentação do Orbit" className="rounded-lg p-2 text-slate-500 hover:bg-black/5 dark:hover:bg-white/10">×</button></div><div className="mt-4 flex flex-wrap gap-2"><Button type="button" onClick={()=>setPage("catalog")}>{t("partner.guideCatalog")}</Button><Button type="button" secondary onClick={()=>document.querySelector("[data-help-tour-trigger]")?.click()}>{t("partner.guideTour")}</Button></div></section>}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"><div className="text-sm"><b>{t("partner.helpTitle")}</b><p className="text-xs text-slate-500 dark:text-slate-400">{t("partner.helpText")}</p></div><div className="w-52"><HelpTour page={page} tenantId="partner-portal" disabled={busy} /></div></div>
        <div data-help-header className="sr-only">Área do sócio</div>
        <div data-help-content>
          {code && page==="developer" && <section className={panel}>
            <div className="flex items-start gap-3"><Code2 className="mt-1 text-emerald-600"/><div><h2 className="text-xl font-semibold">Contribuir com o Órbita</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">O acesso DEV é opcional e depende da aprovação da administração da plataforma. Depois de aprovado, seu perfil e a branch de trabalho de referência aparecerão aqui.</p></div></div>
            {devLoading ? <p role="status" className="mt-5 text-sm text-slate-500">Consultando sua solicitação…</p> : <div className="mt-5 space-y-4">
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <p className="text-sm font-semibold">Conta GitHub</p>
                {devProfile.githubUsername ? <p className="mt-2 text-sm">Conectada: <a className="font-semibold text-emerald-700 underline dark:text-emerald-300" href={"https://github.com/"+encodeURIComponent(devProfile.githubUsername)} target="_blank" rel="noreferrer">@{devProfile.githubUsername}</a>{devProfile.githubConnectionMode === "emulator" ? <span className="ml-2 rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-900">simulação local</span> : null}</p> : <p className="mt-2 text-sm text-slate-500">Nenhuma conta GitHub vinculada.</p>}
                {emulatorGithubLink ? <div className="mt-4 space-y-3"><div className="grid gap-3 sm:grid-cols-[1fr_auto]"><label className="text-sm">Usuário GitHub de teste<input className={inputClass} name="githubUsername" autoComplete="off" maxLength={39} pattern="[A-Za-z0-9\\x2d]{1,39}" placeholder="ex.: seu-usuario" value={devUsername} onChange={event=>setDevUsername(event.target.value)}/></label><div className="self-end"><Button type="button" secondary disabled={devBusy || !devUsername.trim()} onClick={connectDeveloperGithub}>{devBusy ? "Vinculando…" : "Vincular conta de teste"}</Button></div></div><div><Button type="button" secondary disabled={devBusy || devProfile.status === "pending" || devProfile.status === "active"} onClick={startDeveloperGithubOAuth}>{devBusy ? "Conectando…" : "Testar vínculo real com GitHub"}</Button><p className="mt-2 text-xs leading-5 text-slate-500">A opção real exige as credenciais OAuth locais em <code>functions/.secret.local</code>. Ela verifica sua conta GitHub, mas não concede acesso ao repositório.</p></div></div> : <div className="mt-4"><Button type="button" secondary disabled={devBusy || devProfile.status === "pending" || devProfile.status === "active"} onClick={startDeveloperGithubOAuth}>{devBusy ? "Conectando…" : devProfile.githubUsername ? "Reconectar conta GitHub" : "Conectar conta GitHub"}</Button><p className="mt-2 text-xs leading-5 text-slate-500">Você será redirecionado ao GitHub para confirmar sua identidade. O Órbita não armazena o token de acesso retornado.</p></div>}
              </div>
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"><p className="text-sm font-semibold">Situação do acesso</p>
                <p className="mt-2 text-sm">{devProfile.status === "active" ? "Perfil DEV ativo no Órbita" : devProfile.status === "pending" ? "Solicitação pendente de aprovação" : devProfile.status === "rejected" ? "Solicitação recusada. Você pode enviar uma nova solicitação." : devProfile.status === "inactive" ? "Perfil DEV desativado" : "Você ainda não solicitou acesso DEV."}</p><Button type="button" secondary disabled={devLoading || devBusy} onClick={refreshDeveloperProfile}>{devLoading ? "Atualizando…" : "Atualizar situação"}</Button>
                {devProfile.status === "pending" && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">A administração Órbita analisará sua solicitação. Ela permanecerá pendente até uma decisão.</p>}
                {devProfile.status === "active" && <><p className="mt-2 text-sm">Branch individual de referência: <code className="rounded bg-slate-100 px-2 py-1 dark:bg-slate-800">{devProfile.branchName || "dev-orbita-" + devProfile.githubUsername.toLowerCase()}</code></p><p className="mt-2 text-sm">{devProfile.githubAccessStatus === "granted" ? "Acesso GitHub concedido." : devProfile.githubAccessStatus === "invited" ? "Convite enviado pelo GitHub; aceite-o para acessar o repositório." : devProfile.githubAccessStatus === "simulated" ? "Aprovação simulada no emulador; nenhum acesso real ao GitHub foi concedido." : devProfile.githubAccessStatus === "revoked" ? "O acesso ao repositório foi revogado." : "Acesso GitHub ainda não configurado."}</p>{devProfile.githubInvitationUrl && <a className="mt-2 inline-block text-sm text-blue-700 underline dark:text-blue-300" href={devProfile.githubInvitationUrl} target="_blank" rel="noreferrer">Abrir convite GitHub</a>}<p className="mt-2 text-xs text-slate-500">A branch pessoal é criada durante a aprovação. O escopo de branch exige regras compatíveis no GitHub.</p><Button type="button" secondary disabled={devBusy} onClick={deactivateDeveloperAccess}>Desativar meu perfil DEV</Button></>}
                {!["pending","active"].includes(devProfile.status) && <div className="mt-4"><Button type="button" disabled={devBusy || !devProfile.githubUsername} onClick={requestDeveloperAccess}>{devBusy ? "Enviando…" : "Solicitar acesso DEV"}</Button>{!devProfile.githubUsername && <p className="mt-2 text-xs text-slate-500">Vincule sua conta GitHub antes de solicitar.</p>}</div>}
              </div>
              {devProfile.status === "active" && <><DeveloperQualityTimeline /><DeveloperSetupGuide profile={devProfile} /></>}
            </div>}
          </section>}

          {code && page==="sales" && <div className="space-y-5">
            <section className={panel}><h2 className="text-xl font-semibold">Perfil de vendedor Órbita</h2><p className="mt-2 text-sm text-slate-500">Habilite o perfil comercial além do perfil de desenvolvedor. Os clientes poderão consultar valores, conversar pelo sistema ou pelo WhatsApp.</p>
              <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={saveSellerProfile}>
                <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={sellerProfile.enabled} onChange={e=>setSellerProfile({...sellerProfile,enabled:e.target.checked})}/> Publicar perfil de vendedor</label>
                <label className="text-sm">Nome público<input className={inputClass} name="sellerDisplayName" autoComplete="name" maxLength={80} value={sellerProfile.displayName} onChange={e=>setSellerProfile({...sellerProfile,displayName:e.target.value})}/></label>
                <label className="text-sm sm:col-span-2">Apresentação<textarea className={inputClass} name="sellerBio" autoComplete="off" maxLength={500} value={sellerProfile.bio} onChange={e=>setSellerProfile({...sellerProfile,bio:e.target.value})}/></label>
                <fieldset className="sm:col-span-2 flex flex-wrap gap-4"><legend className="mb-2 text-sm font-semibold">Canais de atendimento</legend>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sellerProfile.inAppEnabled} onChange={e=>setSellerProfile({...sellerProfile,inAppEnabled:e.target.checked})}/> Mensagens no Órbita</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sellerProfile.whatsappEnabled} onChange={e=>setSellerProfile({...sellerProfile,whatsappEnabled:e.target.checked})}/> WhatsApp (telefone em Link e contato)</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sellerProfile.pushEnabled} onChange={e=>setSellerProfile({...sellerProfile,pushEnabled:e.target.checked})}/> Push para novas consultas</label>
                </fieldset><p className="sm:col-span-2 text-xs text-slate-500">O push depende de notificações habilitadas neste dispositivo e da categoria “Consultas comerciais”.</p>
                <div className="sm:col-span-2"><Button disabled={busy}>{busy?"Salvando…":"Salvar perfil comercial"}</Button></div>
              </form>
            </section>
            <section className={panel}><h2 className="text-xl font-semibold">Regras de participação do Time</h2><p className="mt-2 text-sm leading-6 text-slate-500">No modelo padrão, o parceiro recebe 50% da receita elegível, 20% é reservado para bonificação e 30% para operação. A parcela do parceiro pode ser dividida entre desenvolvedor e vendedor. No modelo direto, o Time divide 100% da receita do projeto e o cliente paga separadamente os custos de uso do Órbita. Estas regras registram uma proposta; não movimentam dinheiro.</p>
              <form className="mt-4 space-y-3" onSubmit={saveSalesTerms}><label className="block text-sm font-semibold">Modelo<select className={inputClass} value={salesTerms.model} onChange={e=>setSalesTerms({...salesTerms,model:e.target.value})}><option value="orbita_standard">Padrão Órbita · parceiro 50% + 20% bonificação</option><option value="developer_direct">Direto · divisão de 100% entre os integrantes</option></select></label>
              <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Desenvolvedor (%)<input className={inputClass} type="number" min="0" max={salesTerms.model==="orbita_standard"?50:100} step="1" value={salesTerms.developerPercent} onChange={e=>setSalesTerms({...salesTerms,developerPercent:Number(e.target.value)})}/></label><label className="text-sm">Vendedor (%)<input className={inputClass} type="number" min="0" max={salesTerms.model==="orbita_standard"?50:100} step="1" value={salesTerms.sellerPercent} onChange={e=>setSalesTerms({...salesTerms,sellerPercent:Number(e.target.value)})}/></label><label className="text-sm">Majoritário<select className={inputClass} value={salesTerms.majoritaryRole} onChange={e=>setSalesTerms({...salesTerms,majoritaryRole:e.target.value})}><option value="developer">Desenvolvedor</option><option value="seller">Vendedor</option></select></label></div><p className="text-xs text-slate-500">A soma deve totalizar {salesTerms.model==="orbita_standard"?"50%":"100%"} e o majoritário deve ter a maior participação. O desenvolvedor precisa ter perfil ativo; para dividir a parcela com o vendedor, habilite também o perfil comercial.</p><Button disabled={busy}>{busy?"Salvando…":"Salvar regras do Time"}</Button></form>
            </section>
            <section className={panel}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">Consultas recebidas</h2><p className="mt-1 text-sm text-slate-500">Leads enviados pela página Planos. Consulte a simulação e responda com uma condição comercial.</p></div><Button type="button" secondary disabled={salesLoading} onClick={loadSalesWorkspace}>{salesLoading?"Atualizando…":"Atualizar"}</Button></div>
              {salesLoading?<p className="mt-4 text-sm">Carregando consultas…</p>:!salesInbox.length?<p className="mt-4 rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">Nenhuma consulta recebida.</p>:<div className="mt-4 space-y-3">{salesInbox.map(item=><article key={item.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-semibold">{item.customerName||"Cliente"}{item.unreadBySeller&&<span className="ml-2 rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-900">Nova</span>}</h3><p className="text-xs text-slate-500">{item.customerEmail} · {item.customerPhone||"Sem telefone"}</p></div><Button type="button" secondary onClick={()=>openSalesConversation(item.id)}>Ver mensagens</Button></div>
                <p className="mt-2 text-sm">{item.industry||"Plano personalizado"} · Simulação {item.estimatedMonthlyCents!=null?money(item.estimatedMonthlyCents):"—"}/mês{item.offeredMonthlyCents!=null?" · Sua proposta "+money(item.offeredMonthlyCents)+"/mês":""}</p>
                {item.quoteSummary&&<details className="mt-2 text-xs"><summary className="cursor-pointer font-semibold">Ver configuração simulada</summary><pre className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 dark:bg-slate-800">{item.quoteSummary}</pre></details>}
                <p className="mt-2 whitespace-pre-wrap text-sm">{item.lastMessage}</p>{salesMessages[item.id]&&<div className="mt-3 space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">{salesMessages[item.id].map(msg=><p key={msg.id} className="rounded-lg bg-slate-50 p-2 text-sm dark:bg-slate-800"><b>{msg.senderName}: </b>{msg.body}</p>)}</div>}
                <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_180px_auto]"><input className={inputClass} aria-label="Resposta ao cliente" maxLength={2000} name={"sellerReply_"+item.id} autoComplete="off" value={salesReply[item.id]||""} onChange={e=>setSalesReply({...salesReply,[item.id]:e.target.value})} placeholder="Escreva uma resposta"/><input className={inputClass} aria-label="Proposta em reais por mês" name={"sellerOffer_"+item.id} type="number" min="0" step="0.01" value={salesOffer[item.id]??(item.offeredMonthlyCents!=null?item.offeredMonthlyCents/100:"")} onChange={e=>setSalesOffer({...salesOffer,[item.id]:e.target.value})} placeholder="Proposta R$/mês"/><Button type="button" disabled={!salesReply[item.id]?.trim()} onClick={()=>sendSalesReply(item.id)}>Responder</Button></div>
              </article>)}</div>}
            </section>
          </div>}
          {code && page==="collaboration" && <section className={panel}>
            <h2 className="text-xl font-semibold">Perfis de colaboração Órbita</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">Escolha como deseja participar. Você pode atuar com vendas, desenvolvimento ou nos dois perfis. O perfil de desenvolvedor continua dependendo de conexão GitHub e aprovação para acesso ao repositório.</p>
            <form className="mt-5 space-y-5" onSubmit={saveCollaboration}>
              <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="mb-2 text-sm font-semibold">Meus perfis</legend>
                <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"><input type="checkbox" checked={collaboration.profiles.commercial} onChange={e=>setCollaboration(current=>({...current,profiles:{...current.profiles,commercial:e.target.checked}}))}/><span><b className="block">Representante comercial</b><span className="mt-1 block text-xs text-slate-500">Apresente planos, atenda consultas e conecte negócios à Órbita.</span></span></label>
                <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"><input type="checkbox" checked={collaboration.profiles.developer} onChange={e=>setCollaboration(current=>({...current,profiles:{...current.profiles,developer:e.target.checked}}))}/><span><b className="block">Desenvolvedor colaborador</b><span className="mt-1 block text-xs text-slate-500">Contribua com código, modelos e soluções. Conecte o GitHub e solicite acesso na tela Desenvolvimento Órbita.</span></span></label>
              </fieldset>
              <fieldset className="rounded-xl border border-emerald-300/50 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30"><legend className="px-1 text-sm font-semibold">Participação financeira no Órbita</legend>
                <label className="flex items-start gap-3"><input type="checkbox" checked={collaboration.contribution.wantsFinancialContribution} onChange={e=>setCollaboration(current=>({...current,contribution:{...current.contribution,wantsFinancialContribution:e.target.checked,model:e.target.checked?"orbita_standard":"independent",annualBonusEligible:e.target.checked}}))}/><span><b>Quero contribuir para a sustentabilidade do Órbita e participar do modelo padrão</b><span className="mt-1 block text-sm leading-5 text-slate-600 dark:text-slate-300">Recomendado: mantém sua elegibilidade à sociedade, às comissões padrão e à bonificação anual prevista de 20%, conforme regras do programa.</span></span></label>
                {!collaboration.contribution.wantsFinancialContribution && <p className="mt-3 rounded-lg bg-white/70 p-3 text-sm text-slate-700 dark:bg-slate-900/60 dark:text-slate-200">Você escolheu contribuir somente com código/serviços sem participar do modelo financeiro padrão. Custos de consumo da plataforma ainda podem ser cobrados conforme o uso. Você poderá registrar condições comerciais próprias.</p>}
                <p className="mt-3 text-xs leading-5 text-slate-500">Esta opção registra sua preferência; o Órbita ainda não calcula nem transfere bonificações ou comissões automaticamente.</p>
              </fieldset>
              <Button disabled={collaborationBusy || (!collaboration.profiles.commercial && !collaboration.profiles.developer)}>{collaborationBusy?"Salvando…":"Salvar perfis e participação"}</Button>
            </form>
          </section>}
        {code && page==="overview" && <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><div className={panel}><p className="text-sm text-slate-500 dark:text-slate-400">Clientes ativos indicados</p><p className="mt-3 text-3xl font-bold tabular-nums">{activeStores}</p></div><div className={panel}><p className="text-sm text-slate-500 dark:text-slate-400">Total de indicações</p><p className="mt-3 text-3xl font-bold tabular-nums">{report?.referrals.length ?? "—"}</p></div><div className={panel}><p className="text-sm text-slate-500 dark:text-slate-400">Participação prevista</p><p className="mt-3 text-3xl font-bold">50%</p><p className="mt-1 text-xs text-slate-500">Da receita líquida elegível</p></div><div className={panel}><p className="text-sm text-slate-500 dark:text-slate-400">Catálogo público</p><p className="mt-3 text-lg font-bold">{catalog.published ? "Publicado" : "Rascunho"}</p><p className="mt-1 text-xs text-slate-500">Configure em Meu catálogo</p></div></div>
            {reportError && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{reportError}</p>}{!report && !reportError && <p role="status" className="text-sm text-slate-500">Carregando indicadores…</p>}
            <div className={panel}><div className="flex items-center gap-2"><Sparkles className="text-emerald-700"/><h2 className="text-lg font-semibold">Seu papel como sócio</h2></div><p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">Apresente a plataforma, entenda a operação do cliente e monte uma sugestão de pacote. A contratação, a criação da empresa e a ativação dos módulos acontecem somente no fluxo oficial do cliente com a Órbita.</p><div className="mt-5 grid gap-3 sm:grid-cols-3"><button onClick={()=>setPage("catalog")} className="rounded-xl border border-slate-200 p-4 text-left hover:border-emerald-500 dark:border-slate-700"><Globe className="mb-3 text-emerald-700"/><b className="block">Divulgar soluções</b><span className="mt-1 block text-xs text-slate-500">Publique seu catálogo comercial.</span></button><button onClick={()=>setPage("package")} className="rounded-xl border border-slate-200 p-4 text-left hover:border-emerald-500 dark:border-slate-700"><Package className="mb-3 text-emerald-700"/><b className="block">Montar pacote</b><span className="mt-1 block text-xs text-slate-500">Simule uma proposta personalizada.</span></button><button onClick={()=>setPage("referrals")} className="rounded-xl border border-slate-200 p-4 text-left hover:border-emerald-500 dark:border-slate-700"><Users className="mb-3 text-emerald-700"/><b className="block">Acompanhar indicações</b><span className="mt-1 block text-xs text-slate-500">Consulte seus clientes indicados.</span></button><button onClick={()=>setPage("modules")} className="rounded-xl border border-slate-200 p-4 text-left hover:border-emerald-500 dark:border-slate-700"><Package className="mb-3 text-emerald-700"/><b className="block">Conhecer os módulos</b><span className="mt-1 block text-xs text-slate-500">Explore o catálogo Órbita e solicite novas soluções.</span></button></div></div>
          </div>}
          {code && page==="modules" && <section className={panel}><h2 className="text-xl font-semibold">Catálogo de módulos Órbita</h2><p className="mt-2 text-sm leading-6 text-slate-500">Conheça os recursos disponíveis, escolha o que combina com cada negócio e inclua módulos no catálogo que você apresenta. A disponibilidade final depende do plano e da implantação contratada.</p><div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{CATALOG.filter(([id])=>!["overview","support"].includes(id)).map(([id,name,description,Icon])=><article key={id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"><Icon className="mb-3 text-cyan-600 dark:text-cyan-300"/><h3 className="font-semibold">{name}</h3><p className="mt-1 text-sm text-slate-500">{description}</p><div className="mt-4 flex flex-wrap gap-2"><Button type="button" secondary onClick={()=>{setDraftCatalog(current=>({...current,items:current.items.includes(id)?current.items:[...current.items,id]}));setPage("catalog");setNotice(name+" adicionado ao rascunho do catálogo. Salve para manter a alteração.");}}>Adicionar ao meu catálogo</Button><button type="button" className="rounded-lg px-3 py-2 text-sm font-semibold text-emerald-700 underline dark:text-emerald-300" onClick={()=>{toggleQuoteModule(id,true);setPage("package");}}>Incluir na proposta</button></div></article>)}</div><a className="mt-5 inline-block text-sm font-semibold text-emerald-700 underline dark:text-emerald-300" href="/#/suporte?source=socio&type=new_module">Não encontrou o módulo? Solicitar um novo ao time de desenvolvimento</a></section>}
          {code && page==="referrals" && <section className={panel}><h2 className="text-lg font-semibold">Clientes indicados</h2><p className="mt-1 text-sm text-slate-500">Filtre pela data em que a indicação foi registrada. O status exibido é o atual.</p><div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"><label className="text-sm">De<input className={inputClass} name="referralFrom" autoComplete="off" type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label className="text-sm">Até<input className={inputClass} name="referralTo" autoComplete="off" type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><Button type="button" secondary onClick={()=>{setFrom("");setTo("");}}>Limpar</Button></div>{invalidRange ? <p role="alert" className="mt-4 text-sm text-rose-700">A data final deve ser igual ou posterior à inicial.</p> : <div className="mt-5 divide-y divide-slate-200 dark:divide-slate-700">{referrals.length ? referrals.map(r=><div className="flex flex-wrap items-center justify-between gap-3 py-4" key={r.id}><div><p className="font-semibold">Indicação {r.id.slice(0,8)}</p><p className="text-xs text-slate-500">{r.createdAt ? new Date(r.createdAt).toLocaleDateString("pt-BR") : "Data indisponível"}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold dark:bg-slate-800">{({active:"Ativa",pending:"Pendente",inactive:"Inativa",inactive_unpaid:"Desativada por falta de pagamento",canceled_by_customer:"Cancelada pelo cliente"})[r.status] || "Em análise"}</span></div>) : <p className="py-8 text-center text-sm text-slate-500">Nenhuma indicação neste período.</p>}</div>}</section>}
          {code && page==="catalog" && <section className={panel}><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-semibold">Seu site-catálogo Órbita</h2><p className="mt-1 text-sm text-slate-500">Crie uma apresentação com sua identidade e compartilhe antes da reunião com o cliente.</p></div><span className={`rounded-full px-3 py-1.5 text-xs font-bold ${catalog.published ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"}`}>{catalog.published ? "Publicado" : "Rascunho"}</span></div><form className="mt-5 grid gap-4" onSubmit={saveCatalog}><label className="text-sm font-medium">Título principal<input className={inputClass} name="catalogHeadline" autoComplete="off" maxLength={100} required value={draftCatalog.headline} onChange={e=>setDraftCatalog({...draftCatalog,headline:e.target.value})}/></label><label className="text-sm font-medium">Apresentação<textarea className={inputClass+" min-h-32"} name="catalogDescription" autoComplete="off" maxLength={1200} required value={draftCatalog.description} onChange={e=>setDraftCatalog({...draftCatalog,description:e.target.value})}/><span className="mt-1 block text-xs text-slate-500">{draftCatalog.description.length}/1200 caracteres</span></label><label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-700"><input type="checkbox" name="showPhone" value="true" checked={draftCatalog.showPhone===true} onChange={e=>setDraftCatalog({...draftCatalog,showPhone:e.target.checked})}/><span><b>Exibir meu telefone no catálogo público</b><span className="mt-1 block text-xs text-slate-500">Seu telefone só será mostrado no site se você autorizar esta opção.</span></span></label><fieldset><legend className="text-sm font-semibold">Recursos que deseja apresentar</legend><div className="mt-3 grid gap-3 sm:grid-cols-2">{CATALOG.map(([id,label,description,Icon])=><label key={id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 hover:border-emerald-500 dark:border-slate-700"><input type="checkbox" name="catalogItems" value={id} checked={draftCatalog.items.includes(id)} onChange={e=>setDraftCatalog({...draftCatalog,items:e.target.checked ? [...draftCatalog.items,id] : draftCatalog.items.filter(item=>item!==id)})}/><span><b className="flex items-center gap-2 text-sm"><Icon size={16}/>{label}</b><span className="mt-1 block text-xs text-slate-500">{description}</span></span></label>)}</div></fieldset><label className="flex items-start gap-3 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800"><input type="checkbox" name="catalogPublished" value="true" checked={draftCatalog.published} onChange={e=>setDraftCatalog({...draftCatalog,published:e.target.checked})}/><span><b>Publicar meu catálogo</b><span className="mt-1 block text-xs text-slate-500">Ao salvar, qualquer pessoa com o link poderá ver esta apresentação. Você pode despublicar quando quiser.</span></span></label><div className="flex flex-wrap gap-2"><Button disabled={busy || !draftCatalog.items.length}>{busy ? "Salvando…" : "Salvar catálogo"}</Button>{catalogUrl && catalog.published && <Button type="button" secondary onClick={()=>window.open(catalogUrl,"_blank","noopener,noreferrer")}>Abrir catálogo <ExternalLink size={16}/></Button>}</div></form>{catalogUrl && catalog.published && <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950"><p className="text-sm font-semibold">Link público do catálogo</p><p className="mt-2 break-all text-xs">{catalogUrl}</p><Button type="button" secondary onClick={()=>{navigator.clipboard?.writeText(catalogUrl);setNotice("Link do catálogo copiado.");}}><Copy size={15}/> Copiar link</Button></div>}</section>}
          {code && page==="package" && <section className={panel}><QuoteSimulator selectedIndustry={selectedIndustry} setSelectedIndustry={setSelectedIndustry} selection={quoteSelection} setSelection={setQuoteSelection} contactName={contact.name} onCopied={()=>setNotice("Orçamento mensal copiado para compartilhar com o cliente.")}/>{whatsapp&&<a href={whatsapp} target="_blank" rel="noreferrer" className="inline-flex text-sm font-semibold text-emerald-700 underline dark:text-emerald-300">Conversar sobre o orçamento</a>}</section>}
          {code && page==="alerts" && <div className="space-y-4"><div className={panel}><h2 className="text-lg font-semibold">Gerencie seus alertas</h2><p className="mt-2 text-sm text-slate-500">Ative ou desative notificações neste aparelho e escolha as categorias que deseja receber. A permissão pode ser alterada depois, inclusive por aparelho.</p></div><NotificationPreferences /></div>}
          {code && page==="earnings" && <div className="space-y-4"><section className={panel}><h2 className="text-lg font-semibold">Comissões — participação de 50%</h2><p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">A participação prevista é de 50% da receita líquida dos pagamentos confirmados dos clientes indicados, após as tarifas do meio de pagamento. A divisão restante considera 20% para a reserva de bonificação e 30% para a operação Órbita.</p><p className="mt-3 text-sm">Exemplo ilustrativo: em um pagamento bruto de R$ 100,00 com tarifa de R$ 4,00, o líquido é R$ 96,00 e a participação do sócio seria {money(4800)}.</p><p className="mt-3 text-xs text-slate-500">Extrato, conciliação e solicitação de repasses serão habilitados após integração dos pagamentos e webhooks. Nenhum saldo estimado é apresentado como dinheiro disponível.</p></section><section className={panel}><h2 className="text-lg font-semibold">Bonificação anual</h2><p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">20% da receita líquida é destinada à reserva de bonificação. A distribuição depende do fechamento anual, dos pagamentos e estornos conciliados, dos custos apurados e da elegibilidade prevista no regulamento. Os valores só serão exibidos como definitivos após apuração auditável.</p></section></div>}
          {code && page==="contact" && <section className={panel}><h2 className="text-lg font-semibold">Seu link de indicação e contato</h2><form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();enroll(true);}}><label className="text-sm font-medium">Nome público<input className={inputClass} name="publicName" autoComplete="name" required maxLength={80} value={contact.name} onChange={e=>setContact({...contact,name:e.target.value})}/></label><label className="text-sm font-medium">Telefone com DDD<input className={inputClass} name="phone" autoComplete="tel" type="tel" required value={contact.phone} onChange={e=>setContact({...contact,phone:e.target.value.replace(/[^0-9+]/g,"")})}/></label><div className="sm:col-span-2"><Button disabled={busy}>Salvar dados de contato</Button></div></form><div className="mt-5 border-t border-slate-200 pt-5 dark:border-slate-700"><label className="text-sm font-semibold">Link de indicação<input className={inputClass} id="referral-link" name="referralLink" autoComplete="url" readOnly value={new URL("/?indicacao="+code,window.location.origin).href} onFocus={e=>e.target.select()}/></label><Button type="button" secondary onClick={()=>{navigator.clipboard?.writeText(new URL("/?indicacao="+code,window.location.origin).href);setNotice("Link de indicação copiado.");}}><Copy size={16}/> Copiar link</Button>{catalogUrl && <p className="mt-4 break-all text-xs text-slate-500">Catálogo: {catalogUrl}</p>}</div></section>}
          {code && page==="payout" && <section className={panel}><h2 className="text-lg font-semibold">Dados para recebimento</h2><p className="mt-2 text-sm text-slate-500">A chave é criptografada no servidor e a tela exibe somente uma versão mascarada.</p><form onSubmit={savePayout} className="mt-5 grid gap-4 sm:max-w-xl"><label className="text-sm font-medium">Tipo de chave Pix<select className={inputClass} name="pixKeyType" autoComplete="off" value={payout.pixKeyType} onChange={e=>setPayout({...payout,pixKeyType:e.target.value})}><option value="cpf">CPF</option><option value="cnpj">CNPJ</option><option value="email">E-mail</option><option value="phone">Telefone</option><option value="random">Chave aleatória</option></select></label><label className="text-sm font-medium">Chave Pix<input className={inputClass} name="pixKey" autoComplete="off" required maxLength={100} value={payout.pixKey} onChange={e=>setPayout({...payout,pixKey:e.target.value.trim()})} placeholder="Informe sua chave Pix"/></label>{payout.pixKeyMasked && <p className="text-sm">Chave cadastrada: <b>{payout.pixKeyMasked}</b> · {payout.verificationStatus==="verified" ? "Validada" : "Aguardando validação"}</p>}<Button disabled={busy}>{busy ? "Salvando…" : payout.pixKeyMasked ? "Atualizar chave Pix" : "Salvar chave Pix"}</Button></form><div className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">A chave Pix não substitui a conexão autorizada da conta Mercado Pago. Split e repasses dependem de OAuth e aprovação do provedor. Não há transferências reais habilitadas nesta etapa.</div></section>}
          {code && page==="appearance" && <div className="space-y-4"><section className={panel}><h2 className="text-lg font-semibold">Identidade visual do painel</h2><p className="mt-1 text-sm text-slate-500">Personalize as cores que identificam sua área de sócio.</p><form onSubmit={saveAppearance} className="mt-5 grid gap-4 sm:max-w-xl"><label className="flex items-center justify-between gap-4 text-sm font-medium">Cor de fundo<input type="color" name="backgroundColor" autoComplete="off" value={draftAppearance.backgroundColor} onChange={e=>setDraftAppearance({...draftAppearance,backgroundColor:e.target.value})} className="h-11 w-16 cursor-pointer rounded-lg border p-1"/></label><label className="flex items-center justify-between gap-4 text-sm font-medium">Cor de destaque<input type="color" name="accentColor" autoComplete="off" value={draftAppearance.accentColor} onChange={e=>setDraftAppearance({...draftAppearance,accentColor:e.target.value})} className="h-11 w-16 cursor-pointer rounded-lg border p-1"/></label><Button disabled={busy}>Salvar identidade visual</Button></form></section><section className={panel}><h2 className="text-lg font-semibold">Acessibilidade e leitura</h2><div className="mt-4 grid gap-5 sm:grid-cols-2"><fieldset><legend className="text-sm font-medium">Tamanho do texto</legend><div className="mt-2 flex items-center gap-2"><button type="button" disabled={fontScale<=100} onClick={()=>setFontScale(v=>Math.max(100,v-10))} className="rounded-lg border px-3 py-2">A−</button><span className="min-w-14 text-center text-sm tabular-nums">{fontScale}%</span><button type="button" disabled={fontScale>=150} onClick={()=>setFontScale(v=>Math.min(150,v+10))} className="rounded-lg border px-3 py-2">A+</button><button type="button" onClick={()=>setFontScale(100)} className="text-xs underline">Redefinir</button></div></fieldset><label className="text-sm font-medium">Contraste e percepção de cores<select className={inputClass} name="contrast" autoComplete="off" value={contrast} onChange={e=>setContrast(e.target.value)}><option value="standard">Padrão</option><option value="high-contrast">Alto contraste</option><option value="protanopia">Ajuste para protanopia</option><option value="deuteranopia">Ajuste para deuteranopia</option><option value="tritanopia">Ajuste para tritanopia</option><option value="achromatopsia">Escala monocromática</option></select></label></div><p className="mt-4 text-xs text-slate-500">Tema claro/escuro fica disponível no topo do painel. Preferências de leitura são aplicadas neste navegador.</p></section></div>}
        </div>
        <footer className="mt-8 border-t border-slate-200 py-5 text-xs leading-6 text-slate-500 dark:border-slate-800 dark:text-slate-400"><p className="font-semibold">Órbita · Programa de sócios</p><p>O perfil de parceria é separado do ambiente operacional do cliente. A demonstração não cria empresas, não ativa módulos e não gera cobranças.</p><p className="mt-2"><a className="underline" href="/#/planos">Conhecer planos</a> · <a className="underline" href="/#/suporte">Central de suporte</a> · <a className="underline" href="/#/parceiros">Programa de sócios</a></p></footer>
      </main>
    </div>
  </div>;
}
