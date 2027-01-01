import { AppearanceFields } from "../components/AppearanceFields";
import { FontScaleControl } from "../components/FontScale";
import { CollapsibleSection } from "../components/CollapsibleSection";
import { companyCardAppearance } from "../domain/companyCardAppearance";
import { companyThemes, PARTNER_THEME_OPTIONS } from "../../functions/src/domain/companyThemes.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { repository } from "../application/repository";
import { PersonalPreferences } from "../components/PersonalPreferences";
import { companyAppearance } from "../domain/companyAppearance";
import { useTheme } from "../application/useTheme";
import { HelpTour } from "../components/HelpTour";
import { OrbiAvatar } from "../components/OrbiAvatar";
import { NotificationPreferences } from "../components/NotificationPreferences";
import { FunctionsInventory } from "../components/FunctionsInventory";
import { DeveloperVoiceAssistant } from "../components/DeveloperVoiceAssistant";
import { developerVoiceAllowed } from "../domain/developerVoiceAssistant.js";
import { DeveloperSetupGuide } from "../components/DeveloperSetupGuide";
import { DeveloperQualityTimeline } from "../components/DeveloperQualityTimeline";
import { DeveloperProjects } from "../components/DeveloperProjects";
import { DeveloperPortfolioEditor } from "../components/DeveloperPortfolioEditor";
import { LoadingSplash } from "../components/LoadingSplash";
import { AppVersion } from "../components/AppVersion";
import { SidebarSection, SidebarToggle, SidebarMeta, SidebarBackdrop, sidebarPanelClass } from "../components/SidebarNavigation";
import { groupSidebarPages } from "../domain/sidebarNavigation.js";
import { normalizeNavigationSearch } from "../domain/workspaceUsability.js";
import { LanguageSelector } from "../components/LanguageSelector";
import { QUOTE_DEPARTMENTS, createQuoteSelection } from "../domain/quoteCatalog";
import { QuoteSimulator } from "../components/QuoteSimulator";
import Auth from "./Auth";
import { Button } from "../components/ui";
import {
  LayoutDashboard, Users, Wallet, Link2, Palette, Package, Building2,
  Moon, Sun, Copy, ExternalLink, Sparkles, Globe, ShoppingBag,
  Warehouse, Home, LifeBuoy, CheckCircle2, ClipboardList, Bell, Scissors, CalendarDays, Award, Code2, Menu, Search, Contact, LogOut,
} from "lucide-react";

const ICON_BY_MODULE = { products: Package, sales: ShoppingBag, stock: Warehouse, customers: Users, suppliers: Building2, team: Users, finance: Wallet, reports: LayoutDashboard, website: Globe, menus: Globe, employee_vouchers: Wallet, property_management: Home, quality: CheckCircle2, services: Scissors, appointments: CalendarDays, loyalty: Award };
const MODULE_TRANSLATION_KEYS = {
  "real-estate": "realEstate",
  "employee_vouchers": "employeeVouchers",
  "property_management": "propertyManagement",
};
const moduleTranslationKey = id => MODULE_TRANSLATION_KEYS[id] || id;
const CATALOG = [
  ["overview", "publicCatalog.modules.overview.title", "publicCatalog.modules.overview.description", LayoutDashboard],
  ...QUOTE_DEPARTMENTS.filter(department => department.id !== "transport").flatMap(department => department.modules.map(module => {
    if (["cash_sessions","expenses","purchases","communication"].includes(module.id)) return [module.id, module.label, "", ICON_BY_MODULE[module.id] || Package];
    const key = moduleTranslationKey(module.id);
    return [module.id, "publicCatalog.modules." + key + ".title", "publicCatalog.modules." + key + ".description", ICON_BY_MODULE[module.id] || Package];
  })),
  ["support", "publicCatalog.modules.support.title", "publicCatalog.modules.support.description", LifeBuoy],
];
const DEFAULT_CATALOG = {
  headline:"Apresente uma nova forma de organizar sua empresa",
  description:"Conheça a Órbita: uma plataforma de gestão que reúne recursos de acordo com a realidade de cada negócio. Como sócio, posso ajudar você a encontrar um pacote adequado e acompanhar os primeiros passos.",
  items:["overview","products","sales","stock","customers","finance","website","support"],
  published:false,
  showPhone:false,
};
const money = cents => (cents / 100).toLocaleString("pt-BR", { style:"currency", currency:"BRL" });

export function PartnerPortal({ developer = false }) {
  const { t } = useTranslation();
  const [user, setUser] = useState(undefined);
  useEffect(() => repository.observe(setUser), []);
  if (user === undefined) return <LoadingSplash message={t("partnerPortal.loadingPartner")} />;
  if (!user) return <Auth area={developer ? "developer" : "partner"} />;
  if (user.orbitaEmployee) return <main className="mx-auto max-w-xl p-8"><p role="alert">{t("access.employeeDenied")}</p><Button type="button" onClick={()=>repository.logout()}>{t("logout")}</Button></main>;
  return <PartnerWorkspace key={user.uid + ":" + developer} user={user} developer={developer} />;
}

function PartnerWorkspace({ user, developer }) {
  const { t } = useTranslation();
  const userUid = user.uid;
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const [page, setPage] = useState(developer ? "developer" : "overview");
  const guideChapterRef = useRef(null);
  const [initialGuideChapter,setInitialGuideChapter] = useState("local");
  const [sidebarCollapsed,setSidebarCollapsed] = useState(() => localStorage.getItem("orbita-partner-sidebar") === "true");
  const [navSearch,setNavSearch] = useState("");
  const [mobileMenu,setMobileMenu] = useState(false);
  const [reportResult, setReportResult] = useState(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [appearance, setAppearance] = useState({backgroundColor:"#111c37",accentColor:"#60a5fa"});
  const [catalog, setCatalog] = useState(DEFAULT_CATALOG);
  const [draftCatalog, setDraftCatalog] = useState(DEFAULT_CATALOG);
  const [selectedIndustry, setSelectedIndustry] = useState("distributor");
  const [quoteSelection, setQuoteSelection] = useState(() => createQuoteSelection("distributor"));
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileFailed, setProfileFailed] = useState(false);
  const [hasClientWorkspace, setHasClientWorkspace] = useState(false);
  const [clientProfileStatus, setClientProfileStatus] = useState("loading");
  const [enrollmentCode, setCode] = useState("");

  const [contact, setContact] = useState({name:user.name || "",phone:""});
  const [payout, setPayout] = useState({pixKeyType:"cpf",pixKey:"",pixKeyMasked:"",verificationStatus:"not-provided"});
  const [notice,setNotice] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const {theme,toggleTheme,setTheme} = useTheme({preferenceKey:"orbita-partner-theme:"+(userUid || "guest"),defaultMode:"dark"});
  const [contrast,setContrast] = useState(() => localStorage.getItem("orbita-partner-contrast") || "standard");
  const [orbitOpen,setOrbitOpen] = useState(() => localStorage.getItem("orbita-partner-orbit-dismissed") !== "true");
  const [devProfile, setDevProfile] = useState({ status: "not_requested", githubUsername: "", branchName: "" });
  const [devUsername, setDevUsername] = useState("");
  const [devSettledCode, setDevSettledCode] = useState("");
  const [devRefreshing, setDevRefreshing] = useState(false);
  const [devBusy, setDevBusy] = useState(false);
  const [collaboration, setCollaboration] = useState(() => ({profiles:{commercial:!developer,developer},contribution:{wantsFinancialContribution:true,model:"orbita_standard",annualBonusEligible:true}}));
  const [collaborationBusy, setCollaborationBusy] = useState(false);
  const role = developer ? "developer" : "commercial";
  const code = collaboration.profiles[role] === true ? enrollmentCode : "";
  const missingRole = Boolean(enrollmentCode && !code);
  const report = reportResult?.code === code ? reportResult.data : null;
  const reportError = reportResult?.code === code ? reportResult.error : "";
  const devLoading = Boolean(code && devSettledCode !== code) || devRefreshing;
  const areaTitle = t(developer ? "access.developer.title" : "partner.center");
  const voiceAllowed = !profileFailed && devSettledCode === code && developerVoiceAllowed({developer,code,status:devProfile.status,branch:devProfile.branchName});
  function navigateDeveloperVoice(target) {
    if (!voiceAllowed) return;
    if (target.page === "guide") {
      setInitialGuideChapter(target.chapter);
      guideChapterRef.current?.open(target.chapter);
    }
    setPage(target.page);
    setMobileMenu(false);
  }

  const emulatorGithubLink = import.meta.env.MODE === "emulator" || import.meta.env.VITE_USE_EMULATORS === "true";

  useEffect(() => {
    if (!mobileMenu) return;
    const close = event => { if (event.key === "Escape") setMobileMenu(false); };
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = event => { if (event.matches) setMobileMenu(false); };
    window.addEventListener("keydown", close);
    desktop.addEventListener("change", closeOnDesktop);
    return () => { window.removeEventListener("keydown", close); desktop.removeEventListener("change", closeOnDesktop); };
  }, [mobileMenu]);
  useEffect(() => {
    if (contrast === "standard") delete document.documentElement.dataset.colorVision;
    else document.documentElement.dataset.colorVision = contrast;
    localStorage.setItem("orbita-partner-contrast",contrast);
    return () => { delete document.documentElement.dataset.colorVision; };
  },[contrast]);
  useEffect(() => {
    let active = true;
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
        setAppearance(nextAppearance); if (nextAppearance.accessibilityProfile) setContrast(nextAppearance.accessibilityProfile);
        setCatalog(nextCatalog); setDraftCatalog(nextCatalog);
        setCode(data.code); setContact(data.contact || {name:"",phone:""});
        setPayout({pixKeyType:data.payout?.pixKeyType || "cpf",pixKey:"",pixKeyMasked:data.payout?.pixKeyMasked || "",verificationStatus:data.payout?.verificationStatus || "not-provided"});
        setCollaboration({profiles:data.profiles || {commercial:true,developer:false},contribution:data.contribution || {wantsFinancialContribution:true,model:"orbita_standard",annualBonusEligible:true}});
      })
      .catch(e => { if(active) { setError(e.message); setProfileFailed(true); } })
      .finally(() => { if(active) setProfileLoading(false); });
    return () => { active = false; };
  },[userUid]);
  useEffect(() => {
    let active = true;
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
    if (!code || developer) return;
    let active = true;
    httpsCallable(firebase.functions,"partnerReport")({})
      .then(({data}) => { if(active) setReportResult({code, data, error:""}); })
      .catch(e => { if(active) setReportResult({code, data:null, error:e.message}); });
    return () => { active = false; };
  },[userUid,code,developer]);

  async function enroll(update=false) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await httpsCallable(firebase.functions,"partnerEnrollment")(update ? {contact} : {contact,profiles:collaboration.profiles,contribution:collaboration.contribution});
      setContact(response.data.contact || {name:"",phone:""}); setCode(response.data.code);
      if (response.data.profiles) setCollaboration(current=>({...current,profiles:response.data.profiles,contribution:response.data.contribution || current.contribution}));
      setNotice(update ? t("partnerPortal.saveContactUpdated") : t("partnerPortal.enrollmentCompleted"));
    } catch(e) { setError(e.message); } finally { setBusy(false); }
  }
  async function activateRole() {
    setBusy(true); setError("");
    try {
      const {data} = await httpsCallable(firebase.functions,"partnerEnrollment")({action:"activateProfile",role});
      setCollaboration(current=>({...current,profiles:data.profiles}));
    } catch(cause) { setError(cause.message); } finally {setBusy(false);}
  }
  async function saveAppearance(event) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    try {
      const nextAppearance = { appearanceThemes:JSON.parse(form.get("appearanceThemes")), appearanceThemeId:form.get("appearanceThemeId"), appearanceDefaultMode:form.get("appearanceDefaultMode"), backgroundColor:form.get("backgroundColor"), accentColor:form.get("accentColor"), fontFamily:form.get("fontFamily"), accessibilityProfile:form.get("accessibilityProfile") };
      await httpsCallable(firebase.functions,"partnerEnrollment")({action:"appearance",appearance:nextAppearance});
      setAppearance(nextAppearance); setTheme(nextAppearance.appearanceDefaultMode); setContrast(nextAppearance.accessibilityProfile); setNotice(t("partnerPortal.appearanceSaved"));
    } catch(e) { setError(e.message); } finally { setBusy(false); }
  }
  async function saveCatalog(event) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      if (import.meta.env.DEV) {
        const localCatalog = {...draftCatalog, items:[...draftCatalog.items]};
        localStorage.setItem("orbita-partner-catalog:" + code, JSON.stringify({...localCatalog, name:contact.name, phone:localCatalog.showPhone ? contact.phone : ""}));
        setCatalog(localCatalog); setDraftCatalog(localCatalog);
        setNotice(t("partnerPortal.localCatalogSaved"));
      } else {
        const {data} = await httpsCallable(firebase.functions,"partnerEnrollment")({action:"catalog",catalog:draftCatalog});
        setCatalog(data.catalog); setDraftCatalog(data.catalog);
        setNotice(data.catalog.published ? t("partnerPortal.catalogPublished") : t("partnerPortal.catalogDraftSaved"));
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
      setNotice(t("partnerPortal.pixSaved"));
    } catch(e) { setError(e.message); } finally { setBusy(false); }
  }

  const fetchDeveloperProfile = useCallback((isActive) => {
    if (!code || !developer) return Promise.resolve();
    return httpsCallable(firebase.functions, "developerContributions")({ action: "status" }).then(({ data }) => {
      if (!isActive()) return;
      const next = data?.profile || { status: "not_requested", githubUsername: "", branchName: "" };
      setDevProfile(next);
      setDevUsername(next.githubUsername || "");
      const hashParts = window.location.hash.split("?");
      const oauthStatus = new URLSearchParams(hashParts[1] || "").get("github_oauth");
      if (oauthStatus) {
        if (oauthStatus === "connected") setNotice(t("partnerPortal.githubVerified"));
        else if (oauthStatus === "cancelled") setNotice(t("partnerPortal.githubCancelled"));
        else setError(t("partnerPortal.githubLinkFailed"));
        window.history.replaceState(null, "", window.location.pathname + window.location.search + "#/desenvolvedores/portal");
      }
    }).catch(cause => {
      if (isActive()) { setDevProfile({status:"unavailable",githubUsername:"",branchName:""}); setError(cause.message || t("partnerPortal.devProfileFailed")); }
    }).finally(() => {
      if (isActive()) setDevSettledCode(code);
    });
  }, [code, t, developer]);
  useEffect(() => {
    let active = true;
    void fetchDeveloperProfile(() => active);
    return () => { active = false; };
  }, [fetchDeveloperProfile]);
  useEffect(() => {
    if (!voiceAllowed || devBusy) return undefined;
    let active = true, checking = false;
    const recheck = async () => {
      if (checking) return;
      checking = true;
      try { await fetchDeveloperProfile(() => active); } finally { checking = false; }
    };
    const interval = window.setInterval(recheck, 60000);
    window.addEventListener("focus", recheck);
    return () => { active = false; window.clearInterval(interval); window.removeEventListener("focus",recheck); };
  }, [voiceAllowed,devBusy,fetchDeveloperProfile]);
  async function refreshDeveloperProfile() {
    setDevRefreshing(true);
    try { await fetchDeveloperProfile(() => mounted.current); }
    finally { if (mounted.current) setDevRefreshing(false); }
  }
  async function connectDeveloperGithub() {
    setDevBusy(true); setError(""); setNotice("");
    try {
      const { data } = await httpsCallable(firebase.functions, "developerContributions")({
        action: "connectLocal", githubUsername: devUsername.trim(),
      });
      setDevProfile(current => ({ ...current, ...(data.profile || {}) }));
      setNotice(t("partnerPortal.testGithubLinked"));
    } catch (cause) { setError(cause.message || t("partnerPortal.githubUsernameFailed")); }
    finally { setDevBusy(false); }
  }
  async function startDeveloperGithubOAuth() {
    setDevBusy(true); setError(""); setNotice("");
    try {
      const { data } = await httpsCallable(firebase.functions, "githubDeveloperOAuthStart")({});
      if (!data?.authorizationUrl) throw new Error(t("partnerPortal.githubAuthUrlFailed"));
      window.location.assign(data.authorizationUrl);
    } catch (cause) {
      setError(cause.message || t("partnerPortal.githubStartFailed"));
      setDevBusy(false);
    }
  }
  async function requestDeveloperAccess() {
    setDevBusy(true); setError(""); setNotice("");
    try {
      const { data } = await httpsCallable(firebase.functions, "developerContributions")({ action: "request" });
      setDevProfile(current => ({ ...current, status: data.status || "pending" }));
      setNotice(t("partnerPortal.devRequestSent"));
    } catch (cause) { setError(cause.message || t("partnerPortal.devRequestFailed")); }
    finally { setDevBusy(false); }
  }
  async function deactivateDeveloperAccess() {
    if (!window.confirm(t("partnerPortal.deactivateConfirm"))) return;
    setDevBusy(true); setError(""); setNotice("");
    try {
      const { data } = await httpsCallable(firebase.functions, "developerContributions")({ action: "deactivate" });
      setDevProfile(current => ({ ...current, status: data.status || "inactive", branchName: "" }));
      setNotice(t("partnerPortal.devDeactivated"));
    } catch (cause) { setError(cause.message || t("partnerPortal.deactivateFailed")); }
    finally { setDevBusy(false); }
  }

  const [sellerProfile, setSellerProfile] = useState({enabled:false,displayName:"",bio:"",whatsappEnabled:false,inAppEnabled:true,pushEnabled:false});
  const [salesTerms, setSalesTerms] = useState({model:"orbita_standard",majoritaryRole:"developer",developerPercent:50,sellerPercent:0,bonusReservePercent:20,operationPercent:30,customerPaysUsageCosts:false});
  const [salesInbox, setSalesInbox] = useState([]);
  const [salesMessages, setSalesMessages] = useState({});
  const [salesReply, setSalesReply] = useState({});
  const [salesOffer, setSalesOffer] = useState({});
  const [salesVisit, setSalesVisit] = useState(0);
  const [salesSettledKey, setSalesSettledKey] = useState("");
  const [salesRefreshing, setSalesRefreshing] = useState(false);
  const salesKey = code + ":" + salesVisit;
  const salesLoading = Boolean(page === "sales" && code && salesSettledKey !== salesKey) || salesRefreshing;
  const marketplace = useCallback(action => httpsCallable(firebase.functions,"partnerMarketplace")(action), []);
  const fetchSalesWorkspace = useCallback((isActive) => {
    return marketplace({action:"profile"}).then(async ({ data: profileData }) => {
      if (!isActive()) return;
      const seller = profileData?.seller || {};
      setSellerProfile(current=>({...current,...seller}));
      setSalesTerms(current=>({...current,...profileData?.terms}));
      if (seller.enabled !== true || seller.inAppEnabled !== true) {
        setSalesInbox([]);
        return;
      }
      const { data: inboxData } = await marketplace({action:"inbox"});
      if (isActive()) setSalesInbox(inboxData?.conversations || []);
    }).catch(e => { if (isActive()) setError(e.message||t("partnerPortal.salesAreaFailed")); })
      .finally(() => { if (isActive()) setSalesSettledKey(salesKey); });
  }, [marketplace, t, salesKey]);
  async function loadSalesWorkspace() {
    setSalesRefreshing(true);
    setError("");
    try { await fetchSalesWorkspace(() => mounted.current); }
    finally { if (mounted.current) setSalesRefreshing(false); }
  }
  async function saveSellerProfile(event) {
    event.preventDefault();setBusy(true);setError("");setNotice("");
    try { const {data}=await marketplace({action:"configure-seller",seller:sellerProfile});setSellerProfile({...sellerProfile,...data.seller});setNotice(t("partnerPortal.sellerProfileSaved")); }
    catch(e) { setError(e.message||t("partnerPortal.sellerProfileFailed")); }
    finally { setBusy(false); }
  }
  async function saveSalesTerms(event) {
    event.preventDefault();setBusy(true);setError("");setNotice("");
    try { const {data}=await marketplace({action:"configure-terms",terms:salesTerms});setSalesTerms({...salesTerms,...data.terms});setNotice(t("partnerPortal.salesTermsSaved")); }
    catch(e) { setError(e.message||t("partnerPortal.salesTermsFailed")); }
    finally { setBusy(false); }
  }
  async function openSalesConversation(conversationId) {
    try {
      const {data}=await marketplace({action:"messages",conversationId});
      setSalesMessages(current=>({...current,[conversationId]:data.messages||[]}));
      await marketplace({action:"mark-read",conversationId});
      setSalesInbox(current=>current.map(item=>item.id===conversationId?{...item,unreadBySeller:false}:item));
    } catch(e) { setError(e.message||t("partnerPortal.openMessagesFailed")); }
  }
  async function sendSalesReply(conversationId) {
    const message=salesReply[conversationId]||"";
    if(!message.trim()) return;
    try {
      await marketplace({action:"reply",conversationId,message,offerMonthlyCents:salesOffer[conversationId]!==undefined&&salesOffer[conversationId]!==""?Math.round(Number(salesOffer[conversationId])*100):undefined});
      setSalesReply(current=>({...current,[conversationId]:""}));
      await openSalesConversation(conversationId);
      setNotice(t("partnerPortal.replySaved"));
    } catch(e) { setError(e.message||t("partnerPortal.replyFailed")); }
  }
  useEffect(() => {
    if (page !== "sales" || !code) return;
    let active = true;
    void fetchSalesWorkspace(() => active);
    return () => { active = false; };
  }, [page, code, fetchSalesWorkspace]);
  async function saveCollaboration(event) {
    event.preventDefault(); setCollaborationBusy(true); setError(""); setNotice("");
    try {
      const {data} = await httpsCallable(firebase.functions,"partnerEnrollment")({action:"collaboration",contribution:collaboration.contribution});
      setCollaboration({profiles:data.profiles,contribution:data.contribution});
      setNotice(t("partnerPortal.collaborationSaved"));
    } catch(e) { setError(e.message || t("partnerPortal.collaborationFailed")); }
    finally { setCollaborationBusy(false); }
  }


  if (profileLoading) return <LoadingSplash message={t("partnerPortal.loadingPartner")} />;
  const activeStores = report?.referrals.filter(r => r.status === "active").length || 0;
  const referrals = report?.referrals.filter(r => (!from || r.createdAt?.slice(0,10) >= from) && (!to || r.createdAt?.slice(0,10) <= to)) || [];
  const invalidRange = from && to && from > to;
  const catalogUrl = code ? new URL("/#/parceiros/catalogo/" + code,window.location.origin).href : "";
  const whatsapp = contact.phone ? "https://wa.me/" + contact.phone.replace(/\D/g,"") + "?text=" + encodeURIComponent(t("partnerPortal.whatsappGreeting")) : "";

  const partnerPages = [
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
    ["personal","sidebar.myProfile",Contact],
    ["collaboration","partner.nav.collaboration",Users],
    ["sales","partner.nav.sales",ShoppingBag],
  ];
  const pages = developer ? [
    ["developer","developerWorkspace.onboarding",Code2],
    ["projects","developerWorkspace.projects",Package],
    ["guide","developerWorkspace.guide",ClipboardList],
    ["quality","developerWorkspace.quality",CheckCircle2],
    ["inventory","developerWorkspace.inventory",Warehouse],
    ["portfolio","developerWorkspace.portfolio",Contact],
    ["collaboration","developerWorkspace.terms",Users],
    ["alerts","partner.nav.alerts",Bell],
    ["payout","partner.nav.payout",Wallet],
    ["personal","sidebar.myProfile",Contact],
    ["appearance","partner.nav.appearance",Palette],
  ].filter(([id])=>devProfile.status==="active" || !["guide","quality","inventory","portfolio"].includes(id)) : partnerPages;
  const partnerCompact = sidebarCollapsed && !mobileMenu;
  const filteredPages = pages.filter(([,label])=>!navSearch || normalizeNavigationSearch(t(label)).includes(normalizeNavigationSearch(navSearch)));
  const nav = <nav aria-label={areaTitle}>
    {groupSidebarPages(filteredPages,developer ? "developer" : "partner").map((group,i)=><SidebarSection key={group.id} title={t("sidebar.groups."+group.id)} compact={partnerCompact} first={i===0}>
      {group.pages.map(([id,label,Icon]) => <button key={id} type="button" aria-current={page===id ? "page" : undefined} title={t(label)} aria-label={t(label)} onClick={()=>{if(id==="sales" && page!==id) setSalesVisit(current=>current+1);setPage(id);setNotice("");setError("");setMobileMenu(false);setNavSearch("");window.scrollTo({top:0});}} className={`flex w-full items-center rounded-xl py-2.5 text-left text-sm transition ${partnerCompact ? "justify-center px-1" : "gap-3 px-3"} ${page===id ? "bg-brand/10 font-semibold text-brand" : "hover:bg-mist"}`}><Icon size={18} className="shrink-0"/><span className={partnerCompact ? "sr-only" : "min-w-0"}>{t(label)}</span></button>)}
    </SidebarSection>)}
  </nav>;
  const title = code ? t(pages.find(([id]) => id===page)?.[1] || "partner.overviewTitle") : t("partner.completeRegistration");
  const selectedAppearance = companyThemes(appearance, PARTNER_THEME_OPTIONS);
  const modeColors = selectedAppearance.themes[selectedAppearance.id][theme];
  const cardAppearance = companyCardAppearance(modeColors, appearance.fontFamily);
  const shellStyle = {...companyAppearance(modeColors.background, modeColors.accent, appearance.fontFamily), ...cardAppearance.style};
  const inputClass = theme === "dark"
    ? "mt-1 block w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-400 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/40"
    : "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/30";
  const panel = `rounded-2xl border p-5 shadow-sm sm:p-6 ${theme === "dark" ? "border-slate-800 bg-slate-900 text-slate-100" : "border-slate-200 bg-white text-slate-900"}`;

  return <div className="min-h-screen lg:flex" data-company-theme="true" data-card-colors={cardAppearance.ids} style={shellStyle}>
    {code && <SidebarBackdrop open={mobileMenu} onClose={()=>setMobileMenu(false)}/>}
    {code && <aside aria-label={areaTitle} className={sidebarPanelClass(mobileMenu, sidebarCollapsed)}>
      <div className={`mb-3 flex items-center gap-2 ${partnerCompact ? "flex-col justify-center" : "justify-between"}`}><span className="text-xl font-bold text-brand" title={t("brand")}>◉ <span className={partnerCompact ? "sr-only" : ""}>{t("brand")}</span></span><SidebarToggle collapsed={sidebarCollapsed} onToggle={()=>{setSidebarCollapsed(v=>!v);localStorage.setItem("orbita-partner-sidebar",String(!sidebarCollapsed));setNavSearch("");}} onClose={()=>setMobileMenu(false)}/></div>
      {!partnerCompact && <div className="mb-3 rounded-xl border border-current/15 p-3"><p className="text-sm font-semibold">{areaTitle}</p><p className="mt-1 truncate text-xs opacity-75" title={user.email}>{contact.name || user.email}</p></div>}
      {!partnerCompact && <label className="mb-3 flex items-center gap-2"><Search size={16} className="shrink-0"/><input aria-label={t("sidebar.searchMenu")} placeholder={t("sidebar.searchMenu")} value={navSearch} onChange={e=>setNavSearch(e.target.value)}/></label>}
      {nav}
      <div className="mt-auto pt-3">
        <SidebarSection title={t("sidebar.groups.preferences")} compact={partnerCompact}>
          <button type="button" onClick={toggleTheme} className={`flex w-full items-center rounded-xl py-2.5 text-sm hover:bg-mist ${partnerCompact ? "justify-center px-1" : "gap-3 px-3"}`} title={t(theme==="dark" ? "appearance.light" : "appearance.dark")} aria-label={t(theme==="dark" ? "appearance.light" : "appearance.dark")}>{theme==="dark" ? <Sun size={17}/> : <Moon size={17}/>}<span className={partnerCompact ? "sr-only" : ""}>{t(theme==="dark" ? "appearance.light" : "appearance.dark")}</span></button>
          {!partnerCompact && <FontScaleControl/>}<SidebarMeta compact={partnerCompact}/>
        </SidebarSection>
        <button type="button" onClick={()=>repository.logout()} title={t("partner.signOut")} aria-label={t("partner.signOut")} className={`mt-3 flex w-full items-center rounded-xl border border-red-500/30 py-2.5 text-sm font-semibold text-rose-700 dark:text-rose-300 ${partnerCompact ? "justify-center px-1" : "gap-3 px-3"}`}><LogOut size={18}/><span className={partnerCompact ? "sr-only" : ""}>{t("partner.signOut")}</span></button>
      </div>
    </aside>}
    <div className="min-w-0 flex-1">
    <header className={`orbita-workspace-header sticky top-0 z-30 border-b backdrop-blur ${theme === "dark" ? "border-slate-800 bg-slate-950/95 text-slate-100" : "border-slate-200 bg-white/95 text-slate-900"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {code && <button type="button" className="rounded-xl border p-2 lg:hidden" aria-label={t("menu")} aria-expanded={mobileMenu} onClick={()=>setMobileMenu(v=>!v)}><Menu size={20}/></button>}<a href={developer ? "/#/desenvolvedores/portal" : "/#/parceiros/portal"} className={"flex min-w-0 items-center gap-3 " + (code ? "lg:hidden" : "")}><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/80 text-xl font-bold text-white">◉</span><span className="min-w-0"><b className="block text-lg leading-tight tracking-tight">Órbita</b><span className="block text-xs text-slate-500 dark:text-slate-400">{areaTitle}</span></span></a>
        <div className="flex flex-wrap items-center justify-end gap-2"><a href="/#/app" className="rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-2 text-xs font-bold text-cyan-900 hover:bg-cyan-100 dark:border-cyan-900 dark:bg-cyan-950 dark:text-cyan-100 dark:hover:bg-cyan-900">{clientProfileStatus === "loading" ? t("partnerPortal.verifyingClient") : clientProfileStatus === "unavailable" ? t("partnerPortal.openClientArea") : hasClientWorkspace ? t("partner.goClient") : t("partner.startClient")}</a><a href={developer ? "/#/parceiros/portal" : "/#/desenvolvedores/portal"} className="rounded-xl border border-violet-300 px-3 py-2 text-xs font-semibold">{t(developer ? "access.partner.title" : "access.developer.title")}</a><span className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-bold text-violet-800 dark:border-violet-900 dark:bg-violet-950 dark:text-violet-200"><Building2 size={14}/> {t(developer ? "access.developer.title" : "partner.profile")}</span>{!code && <><LanguageSelector compact/><AppVersion compact/></>}<button type="button" onClick={toggleTheme} aria-label={theme==="dark" ? t("partnerPortal.lightTheme") : t("partnerPortal.darkTheme")} className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">{theme==="dark" ? <Sun size={18}/> : <Moon size={18}/>}</button>{!code && <button type="button" onClick={()=>repository.logout()} className="rounded-xl border border-current/15 px-3 py-2 text-sm font-semibold">{t("partner.signOut")}</button>}</div>
      </div>
    </header>

      <main className="orbita-fluid p-4 sm:p-6 lg:p-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3" data-help-title>
          <div><p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-700 dark:text-emerald-300">{t(developer ? "developerWorkspace.title" : "partner.program")}</p><h1 className="mt-2 text-3xl font-bold tracking-tight">{title}</h1><p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{contact.name ? "Olá, " + contact.name + ". " : ""}{t(developer ? "developerWorkspace.subtitle" : "partner.subtitle")}</p></div>
          <div className="flex flex-wrap items-center gap-2">{voiceAllowed && <DeveloperVoiceAssistant key={userUid+":"+devProfile.branchName} profile={devProfile} onNavigate={navigateDeveloperVoice}/>}<span className="rounded-full border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-bold text-violet-800 dark:border-violet-900 dark:bg-violet-950 dark:text-violet-200">{t(developer ? "access.developer.title" : "partner.profile")}</span></div>
        </div>
        {(notice || error) && <div className={`mb-5 rounded-xl border p-4 text-sm ${error ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200" : "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"}`} role={error ? "alert" : "status"}>{error || notice}</div>}
        {!code && !missingRole && !profileFailed && <section className={panel}><h2 className="text-xl font-semibold">{t(developer ? "developerWorkspace.register" : "partner.registrationTitle")}</h2><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{t(developer ? "developerWorkspace.registerHint" : "partner.registrationText")}</p><form className="orbita-adaptive-grid mt-5 grid gap-4 sm:grid-cols-2" onSubmit={event => {event.preventDefault();enroll(false);}}><label className="text-sm font-medium">{t("partner.publicName")}<input className={inputClass} name="publicName" autoComplete="name" required maxLength={80} value={contact.name} onChange={e=>setContact({...contact,name:e.target.value})}/></label><label className="text-sm font-medium">{t("partner.phone")}<input className={inputClass} name="phone" autoComplete="tel" type="tel" placeholder="27999999999" value={contact.phone} onChange={e=>setContact({...contact,phone:e.target.value.replace(/[^0-9+]/g,"")})}/></label><p className="sm:col-span-2 text-sm text-slate-500">{t("access.permissions")}</p><label className="sm:col-span-2 flex items-start gap-2 text-sm"><input type="checkbox" checked={collaboration.contribution.wantsFinancialContribution} onChange={e=>setCollaboration(current=>({...current,contribution:{...current.contribution,wantsFinancialContribution:e.target.checked,model:e.target.checked?"orbita_standard":"independent",annualBonusEligible:e.target.checked}}))}/><span>{t("partnerPortal.financialContribution")}</span></label><div className="sm:col-span-2"><Button disabled={busy || (!collaboration.profiles.commercial && !collaboration.profiles.developer)}>{busy ? t("partner.saving") : t("partner.completeRegistration")}</Button></div></form></section>}
        {missingRole && !profileFailed && <section className={panel}><h2 className="text-xl font-semibold">{t("developerWorkspace.activateRole", {role:areaTitle})}</h2><p className="my-3 text-sm text-slate-500">{t("developerWorkspace.activateHint")}</p><Button type="button" disabled={busy} onClick={activateRole}>{t("developerWorkspace.activate")}</Button></section>}
        {profileFailed && <Button type="button" onClick={()=>window.location.reload()}>{t("partnerPortal.update")}</Button>}
        {code && !developer && <div data-help-workspace className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-950 dark:border-violet-900 dark:bg-violet-950/60 dark:text-violet-100"><span className="font-semibold">{t("partner.workspaceNotice")}</span><span className="text-xs">{t("partner.demoNotice")}</span></div>}
        {code && !developer && orbitOpen && <section className="mb-6 rounded-2xl border border-cyan-200 bg-gradient-to-br from-cyan-50 to-white p-5 dark:border-cyan-900 dark:from-cyan-950/60 dark:to-slate-900"><div className="flex items-start gap-4"><div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-cyan-800 p-1"><OrbiAvatar/></div><div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase tracking-widest text-cyan-800 dark:text-cyan-300">{t("partner.guideEyebrow")}</p><h2 className="mt-1 text-xl font-semibold">{t("partner.guideTitle")}</h2><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{t("partner.guideText")}</p></div><button type="button" onClick={()=>{setOrbitOpen(false);localStorage.setItem("orbita-partner-orbit-dismissed","true");}} aria-label={t("partnerPortal.closeOrbit")} className="rounded-lg p-2 text-slate-500 hover:bg-black/5 dark:hover:bg-white/10">×</button></div><div className="mt-4 flex flex-wrap gap-2"><Button type="button" onClick={()=>setPage("catalog")}>{t("partner.guideCatalog")}</Button><Button type="button" secondary onClick={()=>document.querySelector("[data-help-tour-trigger]")?.click()}>{t("partner.guideTour")}</Button></div></section>}
        {!developer && <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"><div className="text-sm"><b>{t("partner.helpTitle")}</b><p className="text-xs text-slate-500 dark:text-slate-400">{t("partner.helpText")}</p></div><div className="w-52"><HelpTour page={page} tenantId="partner-portal" disabled={busy} /></div></div>}
        <div data-help-header className="sr-only">{t("partnerPortal.partnerArea")}</div>
        <div data-help-content>
          {code && developer && page==="developer" && <section className={panel}>
            <div className="flex items-start gap-3"><Code2 className="mt-1 text-emerald-600"/><div><h2 className="text-xl font-semibold">{t("partnerPortal.contributeOrbita")}</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">{t("partnerPortal.devIntro")}</p></div></div>
            {devLoading ? <p role="status" className="mt-5 text-sm text-slate-500">{t("partnerPortal.checkingRequest")}</p> : <div className="mt-5 space-y-4">
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <p className="text-sm font-semibold">Conta GitHub</p>
                {devProfile.githubUsername ? <p className="mt-2 text-sm">Conectada: <a className="font-semibold text-emerald-700 underline dark:text-emerald-300" href={"https://github.com/"+encodeURIComponent(devProfile.githubUsername)} target="_blank" rel="noreferrer">@{devProfile.githubUsername}</a>{devProfile.githubConnectionMode === "emulator" ? <span className="ml-2 rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-900">{t("partnerPortal.localSimulation")}</span> : null}</p> : <p className="mt-2 text-sm text-slate-500">Nenhuma conta GitHub vinculada.</p>}
                {emulatorGithubLink ? <div className="mt-4 space-y-3"><div className="orbita-adaptive-grid grid gap-3 sm:grid-cols-[1fr_auto]"><label className="text-sm">{t("partnerPortal.githubTestUsername")}<input className={inputClass} name="githubUsername" autoComplete="off" maxLength={39} pattern="[A-Za-z0-9\\x2d]{1,39}" placeholder="ex.: seu-usuario" value={devUsername} onChange={event=>setDevUsername(event.target.value)}/></label><div className="self-end"><Button type="button" secondary disabled={devBusy || !devUsername.trim()} onClick={connectDeveloperGithub}>{devBusy ? "Vinculando…" : "Vincular conta de teste"}</Button></div></div><div><Button type="button" secondary disabled={devBusy || devProfile.status === "pending" || devProfile.status === "active"} onClick={startDeveloperGithubOAuth}>{devBusy ? "Conectando…" : "Testar vínculo real com GitHub"}</Button><p className="mt-2 text-xs leading-5 text-slate-500">A opção real exige as credenciais OAuth locais em <code>functions/.secret.local</code>. Ela verifica sua conta GitHub, mas não concede acesso ao repositório.</p></div></div> : <div className="mt-4"><Button type="button" secondary disabled={devBusy || devProfile.status === "pending" || devProfile.status === "active"} onClick={startDeveloperGithubOAuth}>{devBusy ? "Conectando…" : devProfile.githubUsername ? "Reconectar conta GitHub" : "Conectar conta GitHub"}</Button><p className="mt-2 text-xs leading-5 text-slate-500">{t("partnerPortal.githubRedirect")}</p></div>}
              </div>
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"><p className="text-sm font-semibold">{t("partnerPortal.accessStatus")}</p>
                <p className="mt-2 text-sm">{devProfile.status === "active" ? t("partnerPortal.devActive") : devProfile.status === "pending" ? t("partnerPortal.devPending") : devProfile.status === "rejected" ? t("partnerPortal.devRejected") : devProfile.status === "inactive" ? t("partnerPortal.devInactive") : t("partnerPortal.devNotRequested")}</p><Button type="button" secondary disabled={devLoading || devBusy} onClick={refreshDeveloperProfile}>{devLoading ? "Atualizando…" : "Atualizar situação"}</Button>
                {devProfile.status === "pending" && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">{t("partnerPortal.pendingApproval")}</p>}
                {devProfile.status === "active" && <><p className="mt-2 text-sm">Branch individual de referência: <code className="rounded bg-slate-100 px-2 py-1 dark:bg-slate-800">{devProfile.branchName || "dev-orbita-" + devProfile.githubUsername.toLowerCase()}</code></p><p className="mt-2 text-sm">{devProfile.githubAccessStatus === "granted" ? t("partnerPortal.githubGranted") : devProfile.githubAccessStatus === "invited" ? t("partnerPortal.githubInvited") : devProfile.githubAccessStatus === "simulated" ? t("partnerPortal.githubSimulated") : devProfile.githubAccessStatus === "revoked" ? t("partnerPortal.githubRevoked") : t("partnerPortal.githubNotConfigured")}</p>{devProfile.githubInvitationUrl && <a className="mt-2 inline-block text-sm text-blue-700 underline dark:text-blue-300" href={devProfile.githubInvitationUrl} target="_blank" rel="noreferrer">Abrir convite GitHub</a>}<p className="mt-2 text-xs text-slate-500">{t("partnerPortal.branchInfo")}</p><a href="/#/administracao/login" className="mt-3 block text-sm font-semibold text-brand underline">Administração delegada e colaboração em branches</a><Button type="button" secondary disabled={devBusy} onClick={deactivateDeveloperAccess}>Desativar meu perfil DEV</Button></>}
                {!["pending","active"].includes(devProfile.status) && <div className="mt-4"><Button type="button" disabled={devBusy || !devProfile.githubUsername} onClick={requestDeveloperAccess}>{devBusy ? "Enviando…" : "Solicitar acesso DEV"}</Button>{!devProfile.githubUsername && <p className="mt-2 text-xs text-slate-500">Vincule sua conta GitHub antes de solicitar.</p>}</div>}
              </div>
              {devProfile.status === "active" && <Button type="button" onClick={()=>setPage("guide")}>{t("developerWorkspace.guide")}</Button>}
            </div>}
          </section>}

          {code && developer && page==="projects" && <DeveloperProjects active={devProfile.status==="active"} />}
          {code && developer && page==="guide" && devProfile.status==="active" && <DeveloperSetupGuide key={userUid + ":" + devProfile.githubUsername} profile={devProfile} uid={userUid} initialChapter={initialGuideChapter} chapterRef={guideChapterRef} onOpenInventory={()=>setPage("inventory")} />}
          {code && developer && page==="quality" && devProfile.status==="active" && <DeveloperQualityTimeline />}
          {code && developer && page==="inventory" && devProfile.status==="active" && <FunctionsInventory />}
          {code && developer && page==="portfolio" && devProfile.status==="active" && <DeveloperPortfolioEditor profile={devProfile} onSaved={portfolio=>setDevProfile(current=>({...current,portfolio}))} />}
          {code && developer && page==="developer" && <section className={panel}><h2 className="text-lg font-semibold">{t("developerWorkspace.journey")}</h2><ol className="mt-3 list-decimal space-y-2 pl-5 text-sm"><li>{t("developerWorkspace.step1")}</li><li>{t("developerWorkspace.step2")}</li><li>{t("developerWorkspace.step3")}</li><li>{t("developerWorkspace.step4")}</li><li>{t("developerWorkspace.step5")}</li></ol></section>}
          {code && !developer && page==="sales" && <div className="space-y-5">
            <section className={panel}><h2 className="text-xl font-semibold">{t("partnerPortal.salesProfileTitle")}</h2><p className="mt-2 text-sm text-slate-500">{t("partnerPortal.salesProfileDescription")}</p>
              <form className="orbita-adaptive-grid mt-4 grid gap-4 sm:grid-cols-2" onSubmit={saveSellerProfile}>
                <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={sellerProfile.enabled} onChange={e=>setSellerProfile({...sellerProfile,enabled:e.target.checked})}/> Publicar perfil de vendedor</label>
                <label className="text-sm">{t("partnerPortal.publicName")}<input className={inputClass} name="sellerDisplayName" autoComplete="name" maxLength={80} value={sellerProfile.displayName} onChange={e=>setSellerProfile({...sellerProfile,displayName:e.target.value})}/></label>
                <label className="text-sm sm:col-span-2">{t("partnerPortal.presentation")}<textarea className={inputClass} name="sellerBio" autoComplete="off" maxLength={500} value={sellerProfile.bio} onChange={e=>setSellerProfile({...sellerProfile,bio:e.target.value})}/></label>
                <fieldset className="sm:col-span-2 flex flex-wrap gap-4"><legend className="mb-2 text-sm font-semibold">{t("partnerPortal.supportChannels")}</legend>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sellerProfile.inAppEnabled} onChange={e=>setSellerProfile({...sellerProfile,inAppEnabled:e.target.checked})}/>{t("partnerPortal.orbitaMessages")}</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sellerProfile.whatsappEnabled} onChange={e=>setSellerProfile({...sellerProfile,whatsappEnabled:e.target.checked})}/> {t("partnerPortal.whatsappContact")}</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sellerProfile.pushEnabled} onChange={e=>setSellerProfile({...sellerProfile,pushEnabled:e.target.checked})}/> {t("partnerPortal.newLeadPush")}</label>
                </fieldset><p className="sm:col-span-2 text-xs text-slate-500">{t("partnerPortal.pushHelp")}</p>
                <div className="sm:col-span-2"><Button disabled={busy}>{busy?t("partnerPortal.saving"):t("partnerPortal.salesSaving")}</Button></div>
              </form>
            </section>
            <section className={panel}><h2 className="text-xl font-semibold">{t("partnerPortal.teamRules")}</h2><p className="mt-2 text-sm leading-6 text-slate-500">{t("partnerPortal.teamRulesDetail")}</p>
              <form className="mt-4 space-y-3" onSubmit={saveSalesTerms}><label className="block text-sm font-semibold">{t("partnerPortal.model")}<select className={inputClass} value={salesTerms.model} onChange={e=>setSalesTerms({...salesTerms,model:e.target.value})}><option value="orbita_standard">{t("partnerPortal.standardModel")}</option><option value="developer_direct">{t("partnerPortal.directModel")}</option></select></label>
              <div className="orbita-adaptive-grid grid gap-3 sm:grid-cols-2"><label className="text-sm">{t("partnerPortal.developerPercent")}<input className={inputClass} type="number" min="0" max={salesTerms.model==="orbita_standard"?50:100} step="1" value={salesTerms.developerPercent} onChange={e=>setSalesTerms({...salesTerms,developerPercent:Number(e.target.value)})}/></label><label className="text-sm">{t("partnerPortal.sellerPercent")}<input className={inputClass} type="number" min="0" max={salesTerms.model==="orbita_standard"?50:100} step="1" value={salesTerms.sellerPercent} onChange={e=>setSalesTerms({...salesTerms,sellerPercent:Number(e.target.value)})}/></label><label className="text-sm">{t("partnerPortal.majority")}<select className={inputClass} value={salesTerms.majoritaryRole} onChange={e=>setSalesTerms({...salesTerms,majoritaryRole:e.target.value})}><option value="developer">{t("partnerPortal.developer")}</option><option value="seller">{t("partnerPortal.seller")}</option></select></label></div><p className="text-xs text-slate-500">A soma deve totalizar {salesTerms.model==="orbita_standard"?"50%":"100%"} e o majoritário deve ter a maior participação. O desenvolvedor precisa ter perfil ativo; para dividir a parcela com o vendedor, habilite também o perfil comercial.</p><Button disabled={busy}>{busy?t("partnerPortal.saving"):t("partnerPortal.saveTeamRules")}</Button></form>
            </section>
            <section className={panel}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">{t("partnerPortal.receivedInquiries")}</h2><p className="mt-1 text-sm text-slate-500">{t("partnerPortal.leadsIntro")}</p></div><Button type="button" secondary disabled={salesLoading} onClick={loadSalesWorkspace}>{salesLoading?"Atualizando…":t("partnerPortal.update")}</Button></div>
              {salesLoading?<p className="mt-4 text-sm">{t("partnerPortal.loadingInquiries")}</p>:!salesInbox.length?<p className="mt-4 rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">{t("partnerPortal.noInquiries")}</p>:<div className="mt-4 space-y-3">{salesInbox.map(item=><article key={item.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-semibold">{item.customerName||t("partnerPortal.customer")}{item.unreadBySeller&&<span className="ml-2 rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-900">{t("partnerPortal.new")}</span>}</h3><p className="text-xs text-slate-500">{item.customerEmail} · {item.customerPhone||t("partnerPortal.noPhone")}</p></div><Button type="button" secondary onClick={()=>openSalesConversation(item.id)}>Ver mensagens</Button></div>
                <p className="mt-2 text-sm">{item.industry||t("partnerPortal.customPlan")} · Simulação {item.estimatedMonthlyCents!=null?money(item.estimatedMonthlyCents):"—"}/mês{item.offeredMonthlyCents!=null?" · Sua proposta "+money(item.offeredMonthlyCents)+"/mês":""}</p>
                {item.quoteSummary&&<details className="mt-2 text-xs"><summary className="cursor-pointer font-semibold">{t("partnerPortal.viewSimulation")}</summary><pre className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 dark:bg-slate-800">{item.quoteSummary}</pre></details>}
                <p className="mt-2 whitespace-pre-wrap text-sm">{item.lastMessage}</p>{salesMessages[item.id]&&<div className="mt-3 space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">{salesMessages[item.id].map(msg=><p key={msg.id} className="rounded-lg bg-slate-50 p-2 text-sm dark:bg-slate-800"><b>{msg.senderName}: </b>{msg.body}</p>)}</div>}
                <div className="orbita-adaptive-grid mt-3 grid gap-2 sm:grid-cols-[1fr_180px_auto]"><input className={inputClass} aria-label={t("partnerPortal.replyAria")} maxLength={2000} name={"sellerReply_"+item.id} autoComplete="off" value={salesReply[item.id]||""} onChange={e=>setSalesReply({...salesReply,[item.id]:e.target.value})} placeholder={t("partnerPortal.writeReply")}/><input className={inputClass} aria-label={t("partnerPortal.offerAria")} name={"sellerOffer_"+item.id} type="number" min="0" step="0.01" value={salesOffer[item.id]??(item.offeredMonthlyCents!=null?item.offeredMonthlyCents/100:"")} onChange={e=>setSalesOffer({...salesOffer,[item.id]:e.target.value})} placeholder={t("partnerPortal.offerBRL")}/><Button type="button" disabled={!salesReply[item.id]?.trim()} onClick={()=>sendSalesReply(item.id)}>{t("partnerPortal.respond")}</Button></div>
              </article>)}</div>}
            </section>
          </div>}
          {code && page==="collaboration" && <section className={panel}>
            <h2 className="text-xl font-semibold">{t("partnerPortal.collaborationTitle")}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">{t("partnerPortal.collaborationIntro")}</p>
            <form className="mt-5 space-y-5" onSubmit={saveCollaboration}>
              <p className="text-sm">{t("partnerPortal.myProfiles")}: {[collaboration.profiles.commercial && t("access.partner.title"),collaboration.profiles.developer && t("access.developer.title")].filter(Boolean).join(" · ")}</p>
              <fieldset className="rounded-xl border border-emerald-300/50 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30"><legend className="px-1 text-sm font-semibold">{t("partnerPortal.financialParticipation")}</legend>
                <label className="flex items-start gap-3"><input type="checkbox" checked={collaboration.contribution.wantsFinancialContribution} onChange={e=>setCollaboration(current=>({...current,contribution:{...current.contribution,wantsFinancialContribution:e.target.checked,model:e.target.checked?"orbita_standard":"independent",annualBonusEligible:e.target.checked}}))}/><span><b>{t("partnerPortal.contributeSustainability")}</b><span className="mt-1 block text-sm leading-5 text-slate-600 dark:text-slate-300">{t("partnerPortal.recommendedContribution")}</span></span></label>
                {!collaboration.contribution.wantsFinancialContribution && <p className="mt-3 rounded-lg bg-white/70 p-3 text-sm text-slate-700 dark:bg-slate-900/60 dark:text-slate-200">{t("partnerPortal.financialDisclosure")}</p>}
                <p className="mt-3 text-xs leading-5 text-slate-500">{t("partnerPortal.financialPreferenceDisclosure")}</p>
              </fieldset>
              <a href={developer ? "/#/parceiros/portal" : "/#/desenvolvedores/portal"} className="block text-brand underline">{t(developer ? "access.partner.title" : "access.developer.title")}</a>
              <Button disabled={collaborationBusy}>{collaborationBusy?t("partnerPortal.saving"):t("partnerPortal.saveProfiles")}</Button>
            </form>
          </section>}
        {code && page==="overview" && <div className="space-y-5">
            <div className="orbita-adaptive-grid grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><div className={panel}><p className="text-sm text-slate-500 dark:text-slate-400">{t("partnerPortal.activeReferred")}</p><p className="mt-3 text-3xl font-bold tabular-nums">{activeStores}</p></div><div className={panel}><p className="text-sm text-slate-500 dark:text-slate-400">{t("partnerPortal.totalReferrals")}</p><p className="mt-3 text-3xl font-bold tabular-nums">{report?.referrals.length ?? "—"}</p></div><div className={panel}><p className="text-sm text-slate-500 dark:text-slate-400">{t("partnerPortal.plannedParticipation")}</p><p className="mt-3 text-3xl font-bold">50%</p><p className="mt-1 text-xs text-slate-500">{t("partnerPortal.eligibleRevenue")}</p></div><div className={panel}><p className="text-sm text-slate-500 dark:text-slate-400">{t("partnerPortal.catalogPublic")}</p><p className="mt-3 text-lg font-bold">{catalog.published ? t("partnerPortal.catalogPublished") : t("partnerPortal.catalogDraft")}</p><p className="mt-1 text-xs text-slate-500">{t("partnerPortal.configureCatalog")}</p></div></div>
            {reportError && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{reportError}</p>}{!report && !reportError && <p role="status" className="text-sm text-slate-500">{t("partnerPortal.loadingMetrics")}</p>}
            <div className={panel}><div className="flex items-center gap-2"><Sparkles className="text-emerald-700"/><h2 className="text-lg font-semibold">{t("partnerPortal.partnerRoleTitle")}</h2></div><p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">{t("partnerPortal.partnerRoleDescription")}</p><div className="orbita-adaptive-grid mt-5 grid gap-3 sm:grid-cols-3"><button onClick={()=>setPage("catalog")} className="rounded-xl border border-slate-200 p-4 text-left hover:border-emerald-500 dark:border-slate-700"><Globe className="mb-3 text-emerald-700"/><b className="block">{t("partnerPortal.promoteSolutions")}</b><span className="mt-1 block text-xs text-slate-500">{t("partnerPortal.publishSalesCatalog")}</span></button><button onClick={()=>setPage("package")} className="rounded-xl border border-slate-200 p-4 text-left hover:border-emerald-500 dark:border-slate-700"><Package className="mb-3 text-emerald-700"/><b className="block">{t("partnerPortal.buildPackage")}</b><span className="mt-1 block text-xs text-slate-500">{t("partnerPortal.tailoredOffer")}</span></button><button onClick={()=>setPage("referrals")} className="rounded-xl border border-slate-200 p-4 text-left hover:border-emerald-500 dark:border-slate-700"><Users className="mb-3 text-emerald-700"/><b className="block">{t("partnerPortal.trackReferrals")}</b><span className="mt-1 block text-xs text-slate-500">{t("partnerPortal.reviewReferred")}</span></button><button onClick={()=>setPage("modules")} className="rounded-xl border border-slate-200 p-4 text-left hover:border-emerald-500 dark:border-slate-700"><Package className="mb-3 text-emerald-700"/><b className="block">{t("partnerPortal.exploreModules")}</b><span className="mt-1 block text-xs text-slate-500">{t("partnerPortal.browseCatalog")}</span></button></div></div>
          </div>}
          {code && page==="modules" && <section className={panel}><h2 className="text-xl font-semibold">{t("partnerPortal.catalogTitle")}</h2><p className="mt-2 text-sm leading-6 text-slate-500">{t("partnerPortal.catalogDescription")}</p><div className="orbita-adaptive-grid mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{CATALOG.filter(([id])=>!["overview","support"].includes(id)).map(([id,nameKey,descriptionKey,Icon])=><article key={id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"><Icon className="mb-3 text-cyan-600 dark:text-cyan-300"/><h3 className="font-semibold">{t(nameKey)}</h3><p className="mt-1 text-sm text-slate-500">{t(descriptionKey)}</p><div className="mt-4 flex flex-wrap gap-2"><Button type="button" secondary onClick={()=>{setDraftCatalog(current=>({...current,items:current.items.includes(id)?current.items:[...current.items,id]}));setPage("catalog");setNotice(t("partner.moduleAdded", { name: t(nameKey) }));}}>{t("partnerPortal.addToCatalog")}</Button><button type="button" className="rounded-lg px-3 py-2 text-sm font-semibold text-emerald-700 underline dark:text-emerald-300" onClick={()=>{toggleQuoteModule(id,true);setPage("package");}}>{t("partnerPortal.includeProposal")}</button></div></article>)}</div><a className="mt-5 inline-block text-sm font-semibold text-emerald-700 underline dark:text-emerald-300" href="/#/suporte?source=socio&type=new_module">{t("partnerPortal.requestNewModule")}</a></section>}
          {code && page==="referrals" && <section className={panel}><h2 className="text-lg font-semibold">{t("partnerPortal.referredCustomers")}</h2><p className="mt-1 text-sm text-slate-500">{t("partnerPortal.referralHelp")}</p><div className="orbita-adaptive-grid mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"><label className="text-sm">{t("partnerPortal.dateStart")}<input className={inputClass} name="referralFrom" autoComplete="off" type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label className="text-sm">{t("partnerPortal.dateEnd")}<input className={inputClass} name="referralTo" autoComplete="off" type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><Button type="button" secondary onClick={()=>{setFrom("");setTo("");}}>{t("partnerPortal.dateClear")}</Button></div>{invalidRange ? <p role="alert" className="mt-4 text-sm text-rose-700">{t("partnerPortal.dateOrder")}</p> : <div className="mt-5 divide-y divide-slate-200 dark:divide-slate-700">{referrals.length ? referrals.map(r=><div className="flex flex-wrap items-center justify-between gap-3 py-4" key={r.id}><div><p className="font-semibold">{t("partnerPortal.referralId",{id:r.id.slice(0,8)})}</p><p className="text-xs text-slate-500">{r.createdAt ? new Date(r.createdAt).toLocaleDateString() : t("partnerPortal.dateUnavailable")}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold dark:bg-slate-800">{({active:t("partnerPortal.statusActive"),pending:t("partnerPortal.statusPending"),inactive:t("partnerPortal.statusInactive"),inactive_unpaid:t("partnerPortal.statusInactiveUnpaid"),canceled_by_customer:t("partnerPortal.statusCancelled")})[r.status] || t("partnerPortal.statusUnderReview")}</span></div>) : <p className="py-8 text-center text-sm text-slate-500">{t("partnerPortal.noReferrals")}</p>}</div>}</section>}
          {code && page==="catalog" && <section className={panel}><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-semibold">{t("partnerPortal.catalogSiteTitle")}</h2><p className="mt-1 text-sm text-slate-500">{t("partnerPortal.catalogIntro")}</p></div><span className={`rounded-full px-3 py-1.5 text-xs font-bold ${catalog.published ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"}`}>{catalog.published ? t("partnerPortal.catalogPublished") : t("partnerPortal.catalogDraft")}</span></div><form className="mt-5 grid gap-4" onSubmit={saveCatalog}><label className="text-sm font-medium">{t("partnerPortal.mainHeadline")}<input className={inputClass} name="catalogHeadline" autoComplete="off" maxLength={100} required value={draftCatalog.headline} onChange={e=>setDraftCatalog({...draftCatalog,headline:e.target.value})}/></label><label className="text-sm font-medium">{t("partnerPortal.presentation")}<textarea className={inputClass+" min-h-32"} name="catalogDescription" autoComplete="off" maxLength={1200} required value={draftCatalog.description} onChange={e=>setDraftCatalog({...draftCatalog,description:e.target.value})}/><span className="mt-1 block text-xs text-slate-500">{draftCatalog.description.length}/1200 caracteres</span></label><label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-700"><input type="checkbox" name="showPhone" value="true" checked={draftCatalog.showPhone===true} onChange={e=>setDraftCatalog({...draftCatalog,showPhone:e.target.checked})}/><span><b>{t("partnerPortal.showPhone")}</b><span className="mt-1 block text-xs text-slate-500">{t("partnerPortal.phoneDisclosure")}</span></span></label><fieldset><legend className="text-sm font-semibold">{t("partnerPortal.featuresToPresent")}</legend><div className="orbita-adaptive-grid mt-3 grid gap-3 sm:grid-cols-2">{CATALOG.map(([id,label,description,Icon])=><label key={id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 hover:border-emerald-500 dark:border-slate-700"><input type="checkbox" name="catalogItems" value={id} checked={draftCatalog.items.includes(id)} onChange={e=>setDraftCatalog({...draftCatalog,items:e.target.checked ? [...draftCatalog.items,id] : draftCatalog.items.filter(item=>item!==id)})}/><span><b className="flex items-center gap-2 text-sm"><Icon size={16}/>{t(label)}</b><span className="mt-1 block text-xs text-slate-500">{description ? t(description) : ""}</span></span></label>)}</div></fieldset><label className="flex items-start gap-3 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800"><input type="checkbox" name="catalogPublished" value="true" checked={draftCatalog.published} onChange={e=>setDraftCatalog({...draftCatalog,published:e.target.checked})}/><span><b>{t("partnerPortal.publishCatalog")}</b><span className="mt-1 block text-xs text-slate-500">{t("partnerPortal.publishDisclosure")}</span></span></label><div className="flex flex-wrap gap-2"><Button disabled={busy || !draftCatalog.items.length}>{busy ? t("partnerPortal.saving") : t("partnerPortal.saveCatalog")}</Button>{catalogUrl && catalog.published && <Button type="button" secondary onClick={()=>window.open(catalogUrl,"_blank","noopener,noreferrer")}>Abrir catálogo <ExternalLink size={16}/></Button>}</div></form>{catalogUrl && catalog.published && <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950"><p className="text-sm font-semibold">{t("partnerPortal.publicCatalogLink")}</p><p className="mt-2 break-all text-xs">{catalogUrl}</p><Button type="button" secondary onClick={()=>{navigator.clipboard?.writeText(catalogUrl);setNotice(t("partnerPortal.catalogCopied"));}}><Copy size={15}/> Copiar link</Button></div>}</section>}
          {code && page==="package" && <section className={panel}><QuoteSimulator selectedIndustry={selectedIndustry} setSelectedIndustry={setSelectedIndustry} selection={quoteSelection} setSelection={setQuoteSelection} contactName={contact.name} onCopied={()=>setNotice(t("partnerPortal.monthlyQuoteCopied"))}/>{whatsapp&&<a href={whatsapp} target="_blank" rel="noreferrer" className="inline-flex text-sm font-semibold text-emerald-700 underline dark:text-emerald-300">{t("partnerPortal.discussQuote")}</a>}</section>}
          {code && page==="alerts" && <div className="space-y-4"><div className={panel}><h2 className="text-lg font-semibold">{t("partnerPortal.manageAlerts")}</h2><p className="mt-2 text-sm text-slate-500">{t("partnerPortal.alertDescription")}</p></div><NotificationPreferences /></div>}
          {code && page==="earnings" && <div className="space-y-4"><section className={panel}><h2 className="text-lg font-semibold">{t("partnerPortal.commissions")}</h2><p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">{t("partnerPortal.commissionDescription")}</p><p className="mt-3 text-sm">Exemplo ilustrativo: em um pagamento bruto de R$ 100,00 com tarifa de R$ 4,00, o líquido é R$ 96,00 e a participação do sócio seria {money(4800)}.</p><p className="mt-3 text-xs text-slate-500">{t("partnerPortal.payoutEnablement")}</p></section><section className={panel}><h2 className="text-lg font-semibold">{t("partnerPortal.annualBonus")}</h2><p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">{t("partnerPortal.annualBonusDescription")}</p></section></div>}
          {code && page==="contact" && <section className={panel}><h2 className="text-lg font-semibold">{t("partnerPortal.contactTitle")}</h2><form className="orbita-adaptive-grid mt-4 grid gap-4 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();enroll(true);}}><label className="text-sm font-medium">{t("partnerPortal.publicName")}<input className={inputClass} name="publicName" autoComplete="name" required maxLength={80} value={contact.name} onChange={e=>setContact({...contact,name:e.target.value})}/></label><label className="text-sm font-medium">{t("partnerPortal.phoneWithArea")}<input className={inputClass} name="phone" autoComplete="tel" type="tel" required value={contact.phone} onChange={e=>setContact({...contact,phone:e.target.value.replace(/[^0-9+]/g,"")})}/></label><div className="sm:col-span-2"><Button disabled={busy}>{t("partnerPortal.saveContact")}</Button></div></form><div className="mt-5 border-t border-slate-200 pt-5 dark:border-slate-700"><label className="text-sm font-semibold">{t("partnerPortal.referralLinkLabel")}<input className={inputClass} id="referral-link" name="referralLink" autoComplete="url" readOnly value={new URL("/?indicacao="+code,window.location.origin).href} onFocus={e=>e.target.select()}/></label><Button type="button" secondary onClick={()=>{navigator.clipboard?.writeText(new URL("/?indicacao="+code,window.location.origin).href);setNotice(t("partnerPortal.referralCopied"));}}><Copy size={16}/> Copiar link</Button>{catalogUrl && <p className="mt-4 break-all text-xs text-slate-500">{t("partnerPortal.catalogUrl")}</p>}</div></section>}
          {code && page==="payout" && <section className={panel}><h2 className="text-lg font-semibold">{t("partnerPortal.payoutDetails")}</h2><p className="mt-2 text-sm text-slate-500">{t("partnerPortal.payoutPrivacy")}</p><form onSubmit={savePayout} className="mt-5 grid gap-4 sm:max-w-xl"><label className="text-sm font-medium">{t("partnerPortal.pixType")}<select className={inputClass} name="pixKeyType" autoComplete="off" value={payout.pixKeyType} onChange={e=>setPayout({...payout,pixKeyType:e.target.value})}><option value="cpf">CPF</option><option value="cnpj">CNPJ</option><option value="email">E-mail</option><option value="phone">Telefone</option><option value="random">{t("partnerPortal.randomKey")}</option></select></label><label className="text-sm font-medium">{t("partnerPortal.pixKeyLabel")}<input className={inputClass} name="pixKey" autoComplete="off" required maxLength={100} value={payout.pixKey} onChange={e=>setPayout({...payout,pixKey:e.target.value.trim()})} placeholder={t("partnerPortal.pixPlaceholder")}/></label>{payout.pixKeyMasked && <p className="text-sm">Chave cadastrada: <b>{payout.pixKeyMasked}</b> · {payout.verificationStatus==="verified" ? t("partnerPortal.verified") : t("partnerPortal.awaitingVerification")}</p>}<Button disabled={busy}>{busy ? t("partnerPortal.saving") : payout.pixKeyMasked ? "Atualizar chave Pix" : "Salvar chave Pix"}</Button></form><div className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">{t("partnerPortal.pixDisclaimer")}</div></section>}
          {code && page==="personal" && <PersonalPreferences user={user}/>}
          {code && page==="appearance" && <div className="space-y-4"><form onSubmit={saveAppearance}><AppearanceFields settings={appearance} busy={busy} tenantId={"partner:"+user.uid} themeOptions={PARTNER_THEME_OPTIONS} partner/></form><CollapsibleSection title={t("partnerPortal.textSize")} status="optional"><FontScaleControl/></CollapsibleSection></div>}
        </div>
        <footer className="mt-8 border-t border-slate-200 py-5 text-xs leading-6 text-slate-500 dark:border-slate-800 dark:text-slate-400"><p className="font-semibold">{t("partnerPortal.footer")}</p><p>{t("partnerPortal.profileSeparation")}</p><p className="mt-2"><a className="underline" href="/#/planos">{t("partnerPortal.plans")}</a> · <a className="underline" href="/#/suporte">{t("partnerPortal.support")}</a> · <a className="underline" href={developer ? "/#/desenvolvedores" : "/#/parceiros"}>{t(developer ? "developerWorkspace.title" : "partnerPortal.program")}</a></p></footer>
      </main>
    </div>
  </div>;
}

