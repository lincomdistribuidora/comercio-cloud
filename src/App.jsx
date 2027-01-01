import { CashPage } from "./pages/CashPage";
import { Expenses } from "./pages/Expenses";
import { ReceiptText, Clapperboard } from "lucide-react";
import { companyThemes } from "../functions/src/domain/companyThemes.js";
import { SellerCalculatorTools } from "./components/SellerCalculatorTools";
import { WorkspaceAppActions, WorkspaceAppInstallProvider } from "./components/WorkspaceAppActions";
import { workspaceAppRequest, workspaceAppScope } from "./domain/workspaceApp.js";
import { isSellerAppPath } from "./domain/sellerApp.js";
import { StoreCommunication } from "./pages/StoreCommunication";
import { sellerPageAllowed } from "../functions/src/domain/sellerWorkspaceAccess.js";
import { employeeLoginUrl, employeePathFromLocation } from "./domain/employeeAccess.js";
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { ReferralNotice } from "./components/ReferralNotice";
import { initialProductVoiceWindow, productVoiceWindow } from "./domain/productVoiceWindow.js";
import { MobileWorkspaceBar } from "./components/MobileWorkspaceBar";
import { WorkspaceNavigator, workspacePageLabel } from "./components/WorkspaceNavigator";
import { SkipToContent } from "./components/SkipToContent";
import { usabilityLanguage } from "./domain/workspaceUsability";
const PublicAgenda = lazy(() => import("./pages/PlatformAgenda.jsx").then(m => ({ default: m.PublicAgenda })));
const Menus = lazy(() => import("./pages/Menus.jsx").then((m) => ({ default: m.Menus })));
const TransportWorkspace = lazy(() => import("./pages/TransportWorkspace.jsx").then((m) => ({ default: m.TransportWorkspace })));
const Storefront = lazy(() => import("./pages/Storefront.jsx").then((m) => ({ default: m.Storefront })));
const Recruitment = lazy(() => import("./pages/Recruitment.jsx").then((m) => ({ default: m.Recruitment })));
const WebsiteSettings = lazy(() => import("./pages/WebsiteSettings.jsx").then((m) => ({ default: m.WebsiteSettings })));
import { storefrontRoute } from "./domain/storefront.js";
import { CompanyLogo } from "./components/CompanyLogo";
import { UserProfilePhoto } from "./components/UserProfilePhoto";
import { LoadingSplash } from "./components/LoadingSplash";
import { PosInfo } from "./components/PosInfo";
import { ConnectionStatus } from "./components/ConnectionStatus";
import { StorageStatus } from "./components/StorageStatus";
import { HelpTour } from "./components/HelpTour";
import { PersonalPreferences, PersonalPreferencesSummary } from "./components/PersonalPreferences";
import { IndustrySetupFields } from "./components/IndustrySetupFields";
import { OrbitWelcome } from "./components/OrbitWelcome";
import { websiteSuggestions, effectiveModulesForSettings, industryLabels } from "./domain/industryCatalog";
import { companyAppearance } from "./domain/companyAppearance";
import { companyCardAppearance } from "./domain/companyCardAppearance.js";
const Procurement = lazy(() => import("./components/Procurement.jsx").then((m) => ({ default: m.Procurement })));
const LegacyExport = lazy(() => import("./pages/LegacyExport.jsx").then((m) => ({ default: m.LegacyExport })));
import { legacyExportMenuVisible } from "./domain/legacyExport";
const BackupRestore = lazy(() => import("./pages/BackupRestore.jsx").then((m) => ({ default: m.BackupRestore })));
const Reports = lazy(() => import("./pages/Reports.jsx").then((m) => ({ default: m.Reports })));
import { PanelBackContext, useBackRegistry } from "./application/usePanelBack";
import { SessionGreeting } from "./components/SessionGreeting";
import { AppVersion } from "./components/AppVersion";
import { SidebarSection, SidebarToggle, SidebarMeta, SidebarBackdrop, sidebarPanelClass } from "./components/SidebarNavigation";
import { groupSidebarPages } from "./domain/sidebarNavigation.js";
const PublicSite = lazy(() => import("./pages/PublicSite.jsx").then((m) => ({ default: m.PublicSite })));
const Businesses = lazy(() => import("./pages/Businesses.jsx").then((m) => ({ default: m.Businesses })));
const AppearanceAccessibility = lazy(() => import("./pages/AppearanceAccessibility.jsx").then((m) => ({ default: m.AppearanceAccessibility })));
const PropertyManagement = lazy(() => import("./pages/PropertyManagement.jsx").then((m) => ({ default: m.PropertyManagement })));
const OrbitStudio = lazy(() => import("./pages/OrbitStudio.jsx").then(m => ({ default: m.OrbitStudio })));
const Platform = lazy(() => import("./pages/Platform.jsx").then((m) => ({ default: m.Platform })));
const ClientSimulationOffice = lazy(() => import("./components/ClientSimulationOffice.jsx").then(m => ({ default: m.ClientSimulationOffice })));
const PlatformSupport = lazy(() => import("./pages/Support.jsx").then(m => ({ default: m.Support })));
const QualityManagement = lazy(() => import("./pages/QualityManagement.jsx").then((m) => ({ default: m.QualityManagement })));
const Files = lazy(() => import("./pages/Files.jsx").then((m) => ({ default: m.Files })));

import { useTheme } from "./application/useTheme";
import { Preferences } from "./components/Preferences";
import { NotificationControls } from "./components/NotificationControls";
import { requestStudioNavigation } from "./application/studioNavigation";
import { announceOrbitFeedback } from "./application/orbitFeedback";
import { DemoSessionSwitch } from "./components/DemoSessionSwitch";

import { useTranslation } from "react-i18next";
import {
  LayoutDashboard,
  Package,
  BookOpen,
  ShoppingBag,
  Users,
  BriefcaseBusiness,
  Warehouse,
  Wallet,
  Banknote,
  Settings as SettingsIcon,
  Activity,
  LogOut,
  RefreshCw,
  Contact,
  Truck,
  Menu,
  Bot,
  Ellipsis,
  ChevronLeft,
  ShieldCheck,
  FolderOpen,
  Building2,
  Home,
  ArrowLeft,
  Moon,
  Sun,
  Palette,
  Scissors,
  Award,
  CalendarDays,
  LifeBuoy,
} from "lucide-react";
import { useWorkspace } from "./application/useWorkspace";
import { repository } from "./application/repository";
import { sharedLocal } from "./infrastructure/localServerRepository";
import { isMirror } from "./infrastructure/mirrorSession.js";
import { firebase, isFirebase } from "./infrastructure/firebase";
import { httpsCallable } from "firebase/functions";
import { can } from "./domain/policy";

const EmployeeVouchers = lazy(() => import("./pages/EmployeeVouchers.jsx").then((m) => ({ default: m.EmployeeVouchers })));
const workspacePage = (name) => lazy(() => import("./pages/WorkspacePages.jsx").then((module) => ({ default: module[name] })));
const Overview = workspacePage("Overview");
const Products = workspacePage("Products");
const Stock = workspacePage("Stock");
const Sales = workspacePage("Sales");
const Team = workspacePage("Team");
const Finance = workspacePage("Finance");
const Settings = workspacePage("Settings");
const Usage = workspacePage("Usage");
const Contacts = workspacePage("Contacts");
const BarbershopWorkspace = lazy(() => import("./pages/BarbershopWorkspace.jsx").then((m) => ({ default: m.BarbershopWorkspace })));
const BarbershopLoyalty = lazy(() => import("./pages/BarbershopLoyalty.jsx").then((m) => ({ default: m.BarbershopLoyalty })));
import { Button, Field, Card, WorkspaceCardLayout } from "./components/ui";
import { PageLoadBoundary } from "./components/PageLoadBoundary";
import { ClientErrorReporter } from "./components/ClientErrorReporter";
import { recordClientError } from "./observability/clientErrors";
/** Shell responsivo: autorização visual complementa a verificação obrigatória no servidor. */
export default function App() {
  const [standalonePlatformPage, setStandalonePlatformPage] = useState("platform");
  const [, setMirrorRoute] = useState("");
  const [publicAgendaRoute, setPublicAgendaRoute] = useState(() => /^#\/?agenda(?:\?|$)/.test(window.location.hash));
  useEffect(() => {
    const update = () => { setPublicAgendaRoute(/^#\/?agenda(?:\?|$)/.test(window.location.hash)); if (isMirror) setMirrorRoute(window.location.hash); };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const [page, setPage] = useState("overview");
  const [visitedPages, setVisitedPages] = useState(["overview"]);
  const [activeVoiceListening, setActiveVoiceListening] = useState(false);
  const [pendingVoiceNavigation, setPendingVoiceNavigation] = useState(null);
  const [shortcutReturn, setShortcutReturn] = useState(null);
  const pendingVoiceReturnRef = useRef(null);
  const activeVoiceInstancesRef = useRef(new Set());
  const closeVoiceNavigationRef = useRef(null);
  const [pageSnapshots, setPageSnapshots] = useState({});
  const pageScrollPositions = useRef({});
  const workspaceScope = useRef("");
  const [simulationUid, setSimulationUid] = useState("");
  const w = useWorkspace(page, simulationUid);
  const platformMode = w.user?.platformAdmin === true && (!w.tenant || simulationUid !== w.user.uid);
  const workspaceContextKey = `${w.user?.uid || ""}:${w.tenantId || ""}`;
  const retainedWorkspaceData = useMemo(() => {
    const prefix = `${workspaceContextKey}:`;
    const latestKey = Object.keys(pageSnapshots).filter((key) => key.startsWith(prefix)).at(-1);
    return latestKey ? pageSnapshots[latestKey] : null;
  }, [pageSnapshots, workspaceContextKey]);
  const appData = w.data
    ? {
        ...(retainedWorkspaceData || {}),
        ...w.data,
        settings: w.data.settings || retainedWorkspaceData?.settings,
      }
    : retainedWorkspaceData;
  useEffect(() => {
    const nextScope = `${w.user?.uid || ""}:${w.tenantId || ""}`;
    if (workspaceScope.current !== nextScope) {
      workspaceScope.current = nextScope;
      setPageSnapshots({});
      setVisitedPages(["overview"]);
      pageScrollPositions.current = {};
    }
  }, [w.user?.uid, w.user?.platformAdmin, w.tenantId]);

  useEffect(() => {
    if (!activeVoiceListening) return undefined;
    const warnBeforeLeaving = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    globalThis.addEventListener?.("beforeunload", warnBeforeLeaving);
    return () => globalThis.removeEventListener?.("beforeunload", warnBeforeLeaving);
  }, [activeVoiceListening]);

  useLayoutEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      window.scrollTo({ top: pageScrollPositions.current[page] || 0, left: 0 });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [page]);
  useEffect(() => {
    if (w.tenant?.member?.role !== "seller" || (page !== "overview" && sellerPageAllowed(w.tenant.member, page))) return undefined;
    const destination = sellerPageAllowed(w.tenant.member, "sales") ? "sales" : "communication";
    const frame = window.requestAnimationFrame(() => setPage(destination));
    return () => window.cancelAnimationFrame(frame);
  }, [w.tenant?.member, page]);
  const companyAppearanceSettings = companyThemes(appData?.settings);
  const { theme, toggleTheme } = useTheme(platformMode ? { preferenceKey: "orbita-platform-theme", defaultMode: "dark" } : w.user?.uid && w.tenantId ? {
    preferenceKey:`orbita-theme:${w.user.uid}:${w.tenantId}`,
    defaultMode:companyAppearanceSettings.mode
  } : undefined);
  const activeCompanyColors = companyAppearanceSettings.themes[companyAppearanceSettings.id][theme];
  const cardAppearance = companyCardAppearance(activeCompanyColors, appData?.settings?.fontFamily);
  const [partnerAccessState, setPartnerAccessState] = useState(null);
  const partnerAccess = partnerAccessState && partnerAccessState.uid === w.user?.uid
    ? partnerAccessState.value
    : { status: w.user?.uid && isFirebase ? "loading" : "ready", enrolled: false };
  const [transportApplicationState, setTransportApplicationState] = useState(null);
  const transportApplication = w.user?.uid && !w.tenant && transportApplicationState?.uid === w.user.uid
    ? transportApplicationState.value
    : null;
  const [splashMinimumVisible, setSplashMinimumVisible] = useState(true);
  const lastPageUserUid = useRef("");
  // Contexto em cache mantém o shell e o menu visíveis enquanto as associações são atualizadas.
  const workspaceLoading = w.user === undefined ||
    (w.membershipsLoading && !w.tenant && (!platformMode || workspaceAppRequest(window.location))) ||
    Boolean(w.user && w.tenant && !appData && w.pageLoading);
  useEffect(() => {
    let active = true;
    if (!w.user?.uid || !isFirebase || w.tenant || w.user.platformAdmin) return () => { active = false; };
    httpsCallable(firebase.functions, "transportEnrollment")({ action: "status" })
      .then(({ data }) => {
        if (active) setTransportApplicationState({
          uid: w.user.uid,
          value: data?.status && data.status !== "none" ? data : null,
        });
      })
      .catch((error) => {
        if (active) recordClientError(error, { kind: "firebase-call", page: "#/onboarding", source: "transportEnrollment.status" });
      });
    return () => { active = false; };
  }, [w.user, w.tenantId, w.tenant]);
  useEffect(() => {
    let active = true;
    if (!w.user?.uid || !isFirebase || w.user.orbitaEmployee) return () => { active = false; };
    httpsCallable(firebase.functions, "partnerEnrollment")({ action: "lookup" })
      .then(({ data }) => {
        if (active) setPartnerAccessState({
          uid: w.user.uid,
          value: { status: "ready", enrolled: data?.enrolled === true && data?.profiles?.commercial !== false, developer: data?.profiles?.developer === true },
        });
      })
      .catch((error) => {
        if (active) {
          recordClientError(error, { kind: "firebase-call", page: window.location.hash, source: "partnerEnrollment.lookup" });
          setPartnerAccessState({ uid: w.user.uid, value: { status: "unavailable", enrolled: false } });
        }
      });
    return () => { active = false; };
  }, [w.user]);
  useEffect(() => {
    if (!w.user || workspaceLoading || !splashMinimumVisible) return;
    const timer = window.setTimeout(() => setSplashMinimumVisible(false), 500);
    return () => window.clearTimeout(timer);
  }, [workspaceLoading, w.user, splashMinimumVisible]);
  useEffect(() => {
    if (storefrontRoute(window.location)) return;
    const profile = appData?.settings?.accessibilityProfile || "standard";
    if (profile === "standard") delete document.documentElement.dataset.colorVision;
    else document.documentElement.dataset.colorVision = profile;
    return () => { delete document.documentElement.dataset.colorVision; };
  }, [appData?.settings?.accessibilityProfile]);
  const { t, i18n } = useTranslation();
  const navigationLanguage = usabilityLanguage(i18n.resolvedLanguage || i18n.language);
  const feedback = useMemo(() => w.error
    ? { kind: "error", text: w.error, key: `error:${w.error}` }
    : w.notice
      ? { kind: "success", text: t(w.notice.key, w.notice.values), key: `success:${w.notice.key}:${JSON.stringify(w.notice.values || {})}` }
      : null, [w.error, w.notice, t]);
  const lastFeedbackKeyRef = useRef("");
  useEffect(() => {
    if (!feedback) {
      lastFeedbackKeyRef.current = "";
      return;
    }
    if (lastFeedbackKeyRef.current !== feedback.key) {
      lastFeedbackKeyRef.current = feedback.key;
      announceOrbitFeedback(feedback.kind, feedback.text, { userId: w.user?.uid });
    }
  }, [feedback, w.user?.uid]);
  const backRegistry = useBackRegistry();
  const [onboardIndustries, setOnboardIndustries] = useState([]);
  const [onboardModules, setOnboardModules] = useState([]);
  const [businessName, setBusinessName] = useState("");
  const [transportProfile, setTransportProfile] = useState({ customerType: "", country: "Brasil", state: "Espírito Santo", city: "", organizationName: "" });
  const [transportApplicationBusy, setTransportApplicationBusy] = useState(false);
  const transportProfileValid = ["authority", "union", "operator"].includes(transportProfile.customerType)
    && businessName.trim().length >= 2;
  const [dismissedOrbitWelcomeKeys, setDismissedOrbitWelcomeKeys] = useState({});
  const orbitWelcomeKey = w.user?.uid && w.tenantId
    ? `orbita:orbit-welcome:${w.user.uid}:${w.tenantId}`
    : "";
  const showOrbitWelcome = Boolean(
    appData?.settings?.onboardingComplete && orbitWelcomeKey &&
    dismissedOrbitWelcomeKeys[orbitWelcomeKey] !== true &&
    localStorage.getItem(orbitWelcomeKey) !== "dismissed",
  );
  function dismissOrbitWelcome() {
    localStorage.setItem(orbitWelcomeKey, "dismissed");
    setDismissedOrbitWelcomeKeys((current) => ({ ...current, [orbitWelcomeKey]: true }));
  }
  const [saleContextState, setSaleContextState] = useState(null);
  const saleContext = saleContextState?.scope === workspaceContextKey ? saleContextState.value : null;
  function setSaleContext(value) {
    setSaleContextState(value === null ? null : { scope: workspaceContextKey, value });
  }
  const [mobile, setMobile] = useState(false),
    [platformState, setPlatformState] = useState(null),
    [showBusinesses, setShowBusinesses] = useState(false),
    [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem("orbita:sidebar-collapsed") === "true");
  const [platformSidebarCollapsed, setPlatformSidebarCollapsed] = useState(() => localStorage.getItem("orbita:platform-sidebar-collapsed") === "true");
  const [sellerMenuOpen, setSellerMenuOpen] = useState(false);
  const [headerToolsOpen, setHeaderToolsOpen] = useState(false);
  const [sellerSection, setSellerSection] = useState("sale");
  const [sellerVisit, setSellerVisit] = useState(0);
  const [sellerSaleStep, setSellerSaleStep] = useState(0);
  const [editingSaleName, setEditingSaleName] = useState("");
  const [saleTrail, setSaleTrail] = useState([]);
  const [sellerVoiceOpen, setSellerVoiceOpen] = useState(false);
  const [productVoiceState, dispatchProductVoice] = useReducer(productVoiceWindow, initialProductVoiceWindow);
  useEffect(() => {
    dispatchProductVoice("close");
  }, [w.user?.uid, w.tenantId]);
  useEffect(() => {
    const onHeaderInteraction = (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const header = target.closest("[data-help-header]");
      // Mantém aberto somente o painel do controle acionado.
      document.querySelectorAll("[data-help-header] details[open]").forEach((details) => {
        if (!details.contains(target)) details.open = false;
      });
      if (header && !target.closest("[data-voice-trigger]") && sellerVoiceOpen) {
        globalThis.dispatchEvent?.(new CustomEvent("orbita:stop-voice"));
        setSellerVoiceOpen(false);
      }
      if (header && target.closest("[data-voice-trigger]") && sellerVoiceOpen) {
        globalThis.dispatchEvent?.(new CustomEvent("orbita:stop-voice"));
      }
    };
    document.addEventListener("click", onHeaderInteraction, true);
    return () => document.removeEventListener("click", onHeaderInteraction, true);
  }, [sellerVoiceOpen]);
  useEffect(() => {
    if (!sellerMenuOpen) return undefined;
    const close = event => { if (event.key === "Escape") setSellerMenuOpen(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [sellerMenuOpen]);
  useEffect(() => {
    if (!mobile) return;
    const close = event => { if (event.key === "Escape") setMobile(false); };
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = event => { if (event.matches) setMobile(false); };
    window.addEventListener("keydown", close);
    desktop.addEventListener("change", closeOnDesktop);
    return () => { window.removeEventListener("keydown", close); desktop.removeEventListener("change", closeOnDesktop); };
  }, [mobile]);
  useEffect(() => {
    localStorage.setItem("orbita:platform-sidebar-collapsed", String(platformSidebarCollapsed));
  }, [platformSidebarCollapsed]);
  const compactSidebar = sidebarCollapsed && !mobile;
  useEffect(() => {
    localStorage.setItem("orbita:sidebar-collapsed", String(sidebarCollapsed));
  }, [sidebarCollapsed]);
  const platform = platformState && platformState.uid === w.user?.uid ? platformState.value : null;
  const currentUserUid = w.user?.uid;
  const isPlatformAdmin = w.user?.platformAdmin === true;
  useEffect(() => {
    if (!currentUserUid || storefrontRoute(window.location)) return;
    const params = new URLSearchParams(window.location.search);
    const openBusinesses = params.get("orbitaAfterLogin") === "businesses";
    params.delete("orbitaAfterLogin");
    const query = params.toString();
    const request = workspaceAppRequest(window.location);
    const appPath = request && workspaceAppScope(request.role, request.tenant);
    window.history.replaceState(
      null,
      "",
      `${appPath || (employeePathFromLocation(window.location) ? (isSellerAppPath(window.location.pathname) ? "/vendedor/" : "/") : window.location.pathname)}${query ? `?${query}` : ""}#/app`,
    );
    const sameSessionUser = lastPageUserUid.current === currentUserUid;
    lastPageUserUid.current = currentUserUid;
    let frame = 0;
    const schedulePage = (next, adminPage) => {
      // Keep the route and the platform/simulation state in the same
      // cancellable navigation transition.
      frame = window.requestAnimationFrame(() => {
        if (adminPage) {
          setSimulationUid("");
          setStandalonePlatformPage(adminPage);
        }
        setPage(next);
      });
    };
    if (openBusinesses && !isPlatformAdmin) {
      schedulePage("businesses");
      return () => window.cancelAnimationFrame(frame);
    }
    if (isPlatformAdmin) {
      schedulePage("overview", openBusinesses ? "businesses" : "platform");
      return () => window.cancelAnimationFrame(frame);
    }
    if (!sameSessionUser) {
      schedulePage(localStorage.getItem(`orbita:last-page:${currentUserUid}`) || "overview");
    }
    return () => { if (frame) window.cancelAnimationFrame(frame); };
  }, [currentUserUid, isPlatformAdmin]);
  const commitNavigation = useCallback((next, returnTo = null) => {
    if (!next || next === page) return;
    dispatchProductVoice("close");
    pageScrollPositions.current[page] = window.scrollY;
    if (w.data && w.user?.uid && w.tenantId) {
      const key = `${w.user.uid}:${w.tenantId}:${page}`;
      setPageSnapshots((current) => ({ ...current, [key]: w.data }));
    }
    setVisitedPages((current) => [...new Set([...current, page, next])]);
    setPage(next);
    setShortcutReturn(returnTo ? { ...returnTo, destination: next } : null);
    if (w.user?.uid) localStorage.setItem(`orbita:last-page:${w.user.uid}`, next);
    setMobile(false);
  }, [page, w.data, w.user, w.tenantId]);

  function navigate(next) {
    if (!next || next === page) return;
    if(page==="platformStudio"){requestStudioNavigation(()=>commitNavigation(next));return;}
    pendingVoiceReturnRef.current = null;
    if (activeVoiceInstancesRef.current.size > 0) {
      setPendingVoiceNavigation(next);
      return;
    }
    commitNavigation(next);
  }
  function navigateFromCurrentPage(next) {
    if (!next || next === page) return;
    if(page==="platformStudio"){requestStudioNavigation(()=>commitNavigation(next,{page,scrollY:window.scrollY}));return;}
    const returnTo = { page, scrollY: window.scrollY };
    if (activeVoiceInstancesRef.current.size > 0) {
      pendingVoiceReturnRef.current = returnTo;
      setPendingVoiceNavigation(next);
      return;
    }
    commitNavigation(next, returnTo);
  }
  const commitPendingVoiceNavigation = useCallback((next) => {
    const returnTo = pendingVoiceReturnRef.current;
    pendingVoiceReturnRef.current = null;
    commitNavigation(next, returnTo);
  }, [commitNavigation]);
  useEffect(() => {
    const onVoiceListeningChange = (event) => {
      const { id, listening } = event.detail || {};
      if (!id) return;
      const activeInstances = activeVoiceInstancesRef.current;
      if (listening) activeInstances.add(id);
      else activeInstances.delete(id);
      setActiveVoiceListening(activeInstances.size > 0);
      if (activeInstances.size === 0 && closeVoiceNavigationRef.current) {
        const next = closeVoiceNavigationRef.current;
        closeVoiceNavigationRef.current = null;
        commitPendingVoiceNavigation(next);
      }
    };
    globalThis.addEventListener?.("orbita:voice-listening-change", onVoiceListeningChange);
    return () => globalThis.removeEventListener?.("orbita:voice-listening-change", onVoiceListeningChange);
  }, [commitNavigation, commitPendingVoiceNavigation]);

  function goBack() {
    if (backRegistry.back) {
      backRegistry.back();
      window.scrollTo({ top: 0 });
      return;
    }
    if (shortcutReturn?.destination !== page) return;
    const { page: destination, scrollY } = shortcutReturn;
    pageScrollPositions.current[destination] = scrollY;
    commitNavigation(destination);
  }
  if (publicAgendaRoute) return (
    <Suspense fallback={<main role="status">{t("loading")}</main>}><PublicAgenda /></Suspense>
  );
  if (storefrontRoute(window.location))
    return (
      <Suspense fallback={<main className="grid min-h-screen place-items-center"><p role="status" aria-live="polite">{t("loading")}</p></main>}>
        <Storefront path={storefrontRoute(window.location)} />
      </Suspense>
    );
  if (workspaceLoading || (w.user && splashMinimumVisible))
    return <LoadingSplash tenantId={w.tenantId} settings={appData?.settings} message={t("loading")} />;
  if (!w.user) return (
    <>
      <Suspense fallback={<main className="grid min-h-screen place-items-center"><p role="status" aria-live="polite">{t("loading")}</p></main>}>
        <PublicSite theme={theme} toggleTheme={toggleTheme} />
      </Suspense>
    </>
  );
  if (isFirebase && /^#\/?administracao\/login(?:\?|$)/.test(window.location.hash) && !w.user.platformAdmin) return <main className="mx-auto max-w-xl space-y-5 p-8"><h1 className="text-2xl font-bold">{t("access.admin.title")}</h1><p role="alert">{t("access.adminDenied")}</p><Button onClick={()=>repository.logout()}>{t("logout")}</Button><a className="block text-brand underline" href="/#/app">{t("access.client.title")}</a></main>;
  if (workspaceAppRequest(window.location) && (w.workspaceAppDenied || w.user.platformAdmin || (!w.tenant && !w.membershipsLoading))) return <main className="mx-auto max-w-lg space-y-4 p-8">
    <h1 className="text-xl font-bold">Conta incompatível com este atalho</h1>
    <p role="alert">Este aplicativo está vinculado a uma empresa e a um perfil específico. Entre com a conta autorizada para continuar.</p>
    <Button onClick={async () => { await repository.logout(); window.location.reload(); }}>Entrar com outra conta</Button>
    <a className="block text-brand underline" href="/?area=loja#/login">Acessar outras empresas</a>
  </main>;
  if (w.employeeAccessDenied) return <main className="mx-auto max-w-lg space-y-4 p-8">
    <h1 className="text-xl font-bold">{t("employeeAccess.title")}</h1>
    <p role="alert">{t("employeeAccess.denied")}</p>
    <button className="rounded-xl bg-brand px-4 py-3 text-white" onClick={async () => {
      const url = employeeLoginUrl(w.employeeAccessDenied);
      await repository.logout();
      window.location.assign(url);
    }}>{t("logout")}</button>
  </main>;
  const supportReporter = <ClientErrorReporter tenantId={w.tenantId || ""} menuOpen={mobile} />;
  async function onboard(e) {
    e.preventDefault();
    if (businessName.trim().length < 2 || !onboardModules.some(id=>id!=="transport")) { w.setError("Informe o nome e selecione pelo menos um módulo."); return; }
    if (!onboardIndustries.length) { w.setError("Selecione pelo menos um segmento disponível."); return; }
    if (onboardIndustries.includes("public_transport")) {
      if (!transportProfileValid) {
        w.setError("Selecione o tipo de cliente e informe o nome da organização antes de continuar.");
        return;
      }
      setTransportApplicationBusy(true);
      try {
        const { data } = await httpsCallable(firebase.functions, "transportEnrollment")({ action: "submit", name: businessName, profile: { ...transportProfile, organizationName: businessName.trim() }, moduleSelectionVersion: 2, modules: onboardModules });
        setTransportApplicationState({ uid: w.user.uid, value: data || { status: "pending" } });
      } catch (cause) { w.setError(cause.message || "Não foi possível enviar a solicitação."); }
      finally { setTransportApplicationBusy(false); }
      return;
    }
    await w.run("onboard", { name: businessName, sectors: onboardIndustries, moduleSelectionVersion: 2, modules: onboardModules, siteSuggestions: websiteSuggestions(businessName, onboardIndustries), referral: new URLSearchParams(window.location.search).get("indicacao") });
  }
  if (!w.user.platformAdmin && !w.tenant && transportApplication?.status === "pending")
    return <main className="mx-auto max-w-2xl space-y-5 p-8">
      <h1 className="text-3xl font-bold">Solicitação em análise</h1><SidebarMeta/>
      <Card title="Acesso ao Transporte coletivo">
        <p>Sua solicitação para <strong>{transportApplication.organizationName || businessName}</strong> foi enviada à administração da Órbita. O acesso aos módulos será liberado depois da aprovação.</p>
        <p className="mt-2 text-sm text-slate-500">Após a aprovação, entre novamente ou atualize esta página para abrir o portal.</p>
        <div className="mt-4 flex gap-2"><Button onClick={() => window.location.reload()}>Atualizar situação</Button><Button secondary onClick={() => requestStudioNavigation(()=>repository.logout())}>{t("logout")}</Button></div>
      </Card>
      {supportReporter}
    </main>;
  if (!w.user.platformAdmin && !w.tenant && transportApplication?.status === "approved")
    return <main className="mx-auto max-w-2xl space-y-5 p-8"><SidebarMeta/><Card title="Acesso aprovado"><p>Seu acesso foi aprovado. Atualize a sessão para carregar o estabelecimento e os módulos.</p><Button className="mt-4" onClick={() => window.location.reload()}>Abrir portal</Button></Card>{supportReporter}</main>;
  if (platformMode) {
    const adminPages = [
      ["platform", ShieldCheck], ["platformEstablishments", Building2], ["platformSuggestions", Activity],
      ["platformDevelopers", Users], ["platformTransport", Truck], ["platformPlans", BookOpen],
      ["platformBilling", Wallet], ["platformUsage", Activity], ["platformPayments", Banknote],
      ["platformNotifications", ShieldCheck], ["platformAgenda", CalendarDays], ["platformStudio", Clapperboard],
      ...(isFirebase ? [["platformSupport", LifeBuoy]] : []),
      ["businesses", Building2], ["myProfile", Contact], ["platformProfiles", Users],
    ];
    const owned = w.tenants.filter(x => x.member.role === "owner");
    const selected = owned.find(x => x.id === w.selectedTenantId) || owned[0];
    const label = key => key === "platformSupport" ? t("sidebar.support") : key === "platform" ? t("sidebar.platformPanel") : key === "businesses" ? t("sidebar.testCompanies") : key === "myProfile" ? t("sidebar.myProfile") : key === "platformProfiles" ? t("sidebar.customerPreferences") : workspacePageLabel(key, t, navigationLanguage);
    const adminCompact = platformSidebarCollapsed && !mobile;
    const navigateAdmin = key => { if(key!==standalonePlatformPage)requestStudioNavigation(()=>{setStandalonePlatformPage(key);setMobile(false);window.scrollTo({top:0});}); };
    return (
      <div className="min-h-screen bg-mist text-ink lg:flex" data-company-theme style={{"--brand": theme === "dark" ? "52 211 153" : "20 125 100"}}>
        <SkipToContent target="platform-content" />
        <SidebarBackdrop open={mobile} onClose={()=>setMobile(false)}/>
        <aside id="platform-sidebar" aria-label={t("sidebar.groups.platformManagement")} className={sidebarPanelClass(mobile, platformSidebarCollapsed)}>
          <div className={`mb-3 flex items-center gap-2 ${adminCompact ? "flex-col justify-center" : "justify-between"}`}>
            <h1 className="text-xl font-bold text-brand" title={t("brand")}>◉ <span className={adminCompact ? "sr-only" : ""}>{t("brand")}</span></h1>
            <SidebarToggle mode="mobile" collapsed={platformSidebarCollapsed} onClose={()=>setMobile(false)}/>
          </div>
          {!adminCompact && <div className="mb-3 rounded-2xl border border-current/15 p-3">
            <p className="text-xs font-semibold opacity-75">{t("sidebar.simulate")}</p>
            {selected ? <><select aria-label={t("sidebar.selectCompany")} className="mt-2 w-full" value={selected.id} onChange={e => w.setTenantId(e.target.value)}>{owned.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
              <Button className="mt-3 w-full" disabled={w.busy} onClick={() => requestStudioNavigation(()=>{w.setTenantId(selected.id);setPage("overview");setSimulationUid(w.user.uid);setMobile(false);})}>{t("sidebar.simulateCompany")}</Button></> : <p className="mt-2 text-sm text-slate-500">{t("sidebar.noCompany")}</p>}
          </div>}
          {adminCompact && selected && <button type="button" className="mb-3 grid w-full place-items-center rounded-xl border border-brand/30 p-2 text-brand" title={t("sidebar.simulateCompany")+": "+selected.name} aria-label={t("sidebar.simulateCompany")+": "+selected.name} disabled={w.busy} onClick={()=>requestStudioNavigation(()=>{w.setTenantId(selected.id);setPage("overview");setSimulationUid(w.user.uid);setMobile(false);})}><Building2 size={18}/></button>}
          <nav aria-label={t("sidebar.groups.platformManagement")}>
            {groupSidebarPages(adminPages, "platform").map((group,i)=><SidebarSection key={group.id} title={t("sidebar.groups."+group.id)} compact={adminCompact} first={i===0}>
              {group.pages.map(([key, Icon]) => <button key={key} type="button" onClick={() => navigateAdmin(key)} title={label(key)} aria-label={label(key)} aria-current={standalonePlatformPage === key ? "page" : undefined} className={`flex w-full items-center rounded-xl py-2.5 text-left text-sm ${adminCompact ? "justify-center px-1" : "gap-3 px-3"} ${standalonePlatformPage === key ? "bg-brand/10 font-semibold text-brand" : "hover:bg-mist"}`}><Icon size={18} className="shrink-0"/><span className={adminCompact ? "sr-only" : "min-w-0"}>{label(key)}</span></button>)}
            </SidebarSection>)}
          </nav>
          <div className="mt-auto pt-3">
            <SidebarSection title={t("sidebar.groups.preferences")} compact={adminCompact}>
              <Preferences theme={theme} toggleTheme={toggleTheme} compact={adminCompact}/>
              <SidebarMeta compact={adminCompact}/>
            </SidebarSection>
            <button type="button" onClick={()=>requestStudioNavigation(()=>repository.logout())} title={t("logout")} aria-label={t("logout")} className={`mt-3 flex w-full items-center rounded-xl border border-red-500/30 py-2.5 text-sm font-semibold text-red-700 dark:text-red-300 ${adminCompact ? "justify-center px-1" : "gap-3 px-3"}`}><LogOut size={18} className="shrink-0"/><span className={adminCompact ? "sr-only" : ""}>{t("logout")}</span></button>
          </div>
        </aside>
        <div className="min-w-0 flex-1">
          <MobileWorkspaceBar title={label(standalonePlatformPage)} menuLabel={t("menu")} menuOpen={mobile} onMenu={()=>setMobile(true)}/>
          <header className="orbita-workspace-header relative lg:sticky lg:top-0 z-20 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-surface/95 px-4 py-2 backdrop-blur dark:border-slate-700 sm:px-6">
            <div className="hidden min-w-0 items-center gap-2 lg:flex"><SidebarToggle mode="desktop" controls="platform-sidebar" collapsed={platformSidebarCollapsed} onToggle={()=>setPlatformSidebarCollapsed(v=>!v)}/><div className="min-w-0"><p className="text-xs text-slate-500">{t("sidebar.groups.platformManagement")}</p><h2 className="font-semibold">{label(standalonePlatformPage)}</h2></div></div>
            <div className="flex items-center gap-2"><PosInfo page={standalonePlatformPage}/><NotificationControls user={w.user} tenantId=""/><button type="button" onClick={toggleTheme} aria-label={t(theme === "dark" ? "appearance.light" : "appearance.dark")} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700">{theme === "dark" ? <Sun size={17}/> : <Moon size={17}/>}</button></div>
          </header>
          <main id="platform-content" tabIndex={-1} className="orbita-fluid space-y-6 p-4 sm:p-6">
            <WorkspaceNavigator pages={adminPages} current={standalonePlatformPage} onNavigate={navigateAdmin} labelForPage={label}/>
            {w.notice && <p role="status" className="rounded-xl border border-emerald-500/50 p-3">{t(w.notice.key,w.notice.values)} <button className="underline" onClick={()=>w.setNotice(null)}>{t("sidebar.dismiss")}</button></p>}
            {w.error && <p role="alert" className="rounded-xl border border-red-400 p-3 text-red-600">{w.error} <button className="underline" onClick={() => w.setError("")}>{t("sidebar.dismiss")}</button></p>}
            <WorkspaceCardLayout><PageLoadBoundary pageName={standalonePlatformPage} onReturn={() => navigateAdmin("platform")}><Suspense fallback={<p role="status">{t("sidebar.loading")}</p>}>
              {standalonePlatformPage === "platformStudio" ? <OrbitStudio user={w.user}/> : standalonePlatformPage === "platformSupport" && isFirebase ? <PlatformSupport key={w.user.uid} embedded/> : standalonePlatformPage === "businesses" ? <><Businesses run={w.run} busy={w.busy} tenantId="" onMembershipChanged={w.reload}/>{isFirebase&&<ClientSimulationOffice key={w.user.uid} user={w.user}/>}</> : standalonePlatformPage === "myProfile" ? <PersonalPreferences user={w.user}/> : standalonePlatformPage === "platformProfiles" ? <PersonalPreferencesSummary/> : <Platform user={w.user} onMembershipChanged={w.reload} onNavigate={navigateAdmin} section={standalonePlatformPage === "platform" ? "overview" : standalonePlatformPage.replace("platform", "").toLowerCase()}/>}
            </Suspense></PageLoadBoundary></WorkspaceCardLayout>
          </main>
        </div>
        {supportReporter}
      </div>
    );
  }
  if (!w.tenant)
    return (
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-bold">◉ {t("brand")}</h1><SidebarMeta/></div>
        {w.error && (
          <p role="alert" className="mb-4 text-red-600 dark:text-red-400">
            {w.error}
          </p>
        )}
        <ReferralNotice uid={w.user.uid}/>
          <Card title={t("onboard.title")}>
          <form onSubmit={onboard} className="space-y-5">
            <p className="text-sm text-slate-500">Informe o nome e os segmentos da organização. Você poderá ajustar os módulos e o site depois.</p>
            <Field label="Nome da organização" name="name" value={businessName} onChange={e=>setBusinessName(e.target.value)} placeholder="Digite o nome da sua empresa" required minLength={2} maxLength={120}/>
            <IndustrySetupFields industries={onboardIndustries} onIndustriesChange={setOnboardIndustries} modules={onboardModules} onModulesChange={setOnboardModules} businessName={businessName} showSitePreview={false} showInstagramGuidance={false} transportProfile={transportProfile} onTransportProfileChange={setTransportProfile}/>
            {onboardModules.includes("website") && !onboardIndustries.includes("public_transport") && <details className="rounded-xl border border-slate-400/40 p-4"><summary className="cursor-pointer font-semibold">Sugestões para site e Instagram (opcional)</summary><div className="mt-3 space-y-2 text-sm"><p>O site começa como rascunho, sem publicação automática.</p><p><b>Chamada:</b> {websiteSuggestions(businessName,onboardIndustries).headline}</p><p><b>Sobre:</b> {websiteSuggestions(businessName,onboardIndustries).description}</p><p>Conecte uma conta profissional do Instagram depois, se desejar.</p></div></details>}
            <Button disabled={w.busy || transportApplicationBusy || businessName.trim().length < 2 || !onboardIndustries.length || !onboardModules.some(id=>id!=="transport") || (onboardIndustries.includes("public_transport") && !transportProfileValid)}>{transportApplicationBusy || w.busy ? "Enviando…" : onboardIndustries.includes("public_transport") ? "Solicitar acesso" : "Criar empresa"}</Button>
          </form>
        </Card>
        <div className="mt-4"><PersonalPreferences user={w.user} key={w.user.uid}/></div>
        <button
          type="button"
          className="mt-5 text-sm font-medium text-brand underline"
          onClick={() => setShowBusinesses((value) => !value)}
        >
          {showBusinesses ? "Fechar gerenciamento de empresas" : "Gerenciar minhas empresas"}
        </button>
        {showBusinesses && (
          <div className="mt-6">
            <Businesses run={w.run} busy={w.busy} tenantId="" />
          </div>
        )}
        <button className="mt-5 block text-sm" onClick={() => requestStudioNavigation(()=>repository.logout())}>
          {t("logout")}
        </button>
        {supportReporter}
      </main>
    );
  const member = w.tenant.member;
  const sellerMode = member.role === "seller";
  const sectors = Array.isArray(appData?.settings?.sectors) && appData.settings.sectors.length
    ? appData.settings.sectors
    : appData?.settings?.sector ? [appData.settings.sector === "snack" ? "snack_bar" : appData.settings.sector] : [];
  const segmentNames = industryLabels(sectors);
  // Compatibilidade defensiva: módulos antigos/incompatíveis não aparecem nem em contas já criadas.
  const enabledModules = new Set(effectiveModulesForSettings(appData?.settings));
  const hasModule = (id) => enabledModules.has(id);
  const canUseTransport = member.role === "owner" || hasModule("transport_communications") || ["transport.manage", "transport.admin", "transport.staff", "transport.plan", "transport.fleet", "transport.shifts", "transport.operations", "transport.attendance", "transport.maintenance", "transport.communicate", "transport.video", "transport.video.request", "transport.legal"].some((permission) => can(member, permission));
  const isRealEstate = sectors.some((sector) => ["real_estate", "real_estate_agent", "construction_company"].includes(sector));
  const pages = [
    ...(member.role === "owner" ? [["businesses", Building2]] : []),
    ["overview", LayoutDashboard],
    ...((isFirebase || isMirror) && !w.user.orbitaEmployee ? [["myProfile", Contact]] : []),
    ...(hasModule("communication") ? [["communication", Contact]] : []),
    ...(hasModule("transport") && canUseTransport ? [["transport", Truck]] : []),
    ...(hasModule("quality") && member.role === "owner" ? [["quality", ShieldCheck]] : []),
    ...(hasModule("property_management") && isRealEstate && (member.role === "owner" || can(member, "properties.manage")) ? [["properties", Home]] : []),
    ...(hasModule("products") ? [["products", Package]] : []),
    ...(hasModule("sales") ? [["sales", ShoppingBag]] : []),
    ...(hasModule("stock") ? [["stock", Warehouse]] : []),
    ...(hasModule("purchases") && can(member, "stock.adjust") ? [["purchases", Truck]] : []),
    ...(hasModule("reports") && can(member, "reports.view") ? [["reports", Activity]] : []),
    ...(hasModule("customers") ? [["customers", Contact]] : []),
    ...(hasModule("services") || hasModule("appointments") ? [["services", Scissors]] : []),
    ...(hasModule("loyalty") ? [["loyalty", Award]] : []),
    ...(hasModule("suppliers") ? [["suppliers", Truck]] : []),
    ...((hasModule("team") || hasModule("transport_staff")) && can(member, "employees.manage") ? [["team", Users]] : []),
    ...(hasModule("cash_sessions") && can(member, "finance.manage") ? [["cash", Banknote]] : []),
    ...(hasModule("expenses") && can(member, "finance.manage") ? [["expenses", ReceiptText]] : []),
    ...(hasModule("finance") && can(member, "finance.manage") ? [["finance", Wallet]] : []),
    ...((isFirebase || isMirror) && hasModule("recruitment") && member.role !== "seller" && can(member, "recruitment.manage") ? [["recruitment", BriefcaseBusiness]] : []),
    ...(hasModule("website") && can(member, "website.manage") ? [["website", Building2]] : []),
    ...(hasModule("menus") && can(member, "website.manage") ? [["menus", BookOpen]] : []),
    ...(hasModule("employee_vouchers") && (member.role === "owner" || member.voucherEnabled || member.voucherHistoryEnabled || (appData?.employeeLedger?.length || 0) > 0) ? [["vouchers", Wallet]] : []),
    ...(can(member, "files.manage") && !isFirebase && !isMirror ? [["files", FolderOpen]] : []),
    ...(member.role !== "owner" ? [["backup", FolderOpen]] : []),
    ...(member.role === "owner" ? [
      ...(w.user.platformAdmin && legacyExportMenuVisible(import.meta.env, window.location.hostname) ? [["legacyExport", FolderOpen]] : []),
      ["backup", FolderOpen],
      ["usage", Activity],
      ["settings", SettingsIcon],
      ["appearance", Palette],
    ] : []),
  ];
  const catalogConnectionControls = isFirebase && hasModule("products") && w.catalogPage
    ? {
        page: w.catalogPage,
        sync: w.catalogSyncStatus,
        onRefresh: w.refreshCatalog,
        ...(member.role === "owner" ? {
          pending: w.pendingCatalog,
          onSend: w.sendCatalogPending,
          onOpenQueue: () => navigateFromCurrentPage("backup"),
        } : {}),
      }
    : null;
  const props = {
    sellerMode, sellerSection, onSaleTrailChange: setSaleTrail, onActiveSaleNameChange: setEditingSaleName, onSaleStepChange: setSellerSaleStep, sellerVoiceOpen, setSellerVoiceOpen,
    productVoiceState, dispatchProductVoice,
    data: w.data,
    member,
    run: w.run,
    busy: w.busy,
    simulation: isMirror,
    tenantId: w.tenantId,
    tenantName: w.tenant.name,
    onRestored: w.reload,
    onOpenCash: () => { navigateFromCurrentPage("cash"); setMobile(false); window.scrollTo({ top: 0 }); },
    onOpenStock: () => { navigateFromCurrentPage("stock"); setMobile(false); window.scrollTo({ top: 0 }); },
    onOpenServices: () => { navigateFromCurrentPage("services"); setMobile(false); window.scrollTo({ top: 0 }); },
    onOpenProducts: () => { navigateFromCurrentPage("products"); setMobile(false); window.scrollTo({ top: 0 }); },
    onOpenSuppliers: () => { navigateFromCurrentPage("suppliers"); setMobile(false); window.scrollTo({ top: 0 }); },
    onOpenRecruitment: () => navigateFromCurrentPage("recruitment"),
    onOpenWebsite: () => navigateFromCurrentPage("website"),
    onOpenSettings: () => { navigateFromCurrentPage("settings"); setMobile(false); window.scrollTo({ top: 0 }); },
    user: w.user,
    onMembershipChanged: w.reload,
    saleContext,
    onNewSale: (customerId) => {
      setSaleContext({ customerId, token: crypto.randomUUID() });
      pageScrollPositions.current.sales = 0;
      navigateFromCurrentPage("sales");
      setMobile(false);
      window.scrollTo({ top: 0 });
    },
  };
  async function loadPlatform() {
    try {
      setPlatformState({ uid: w.user.uid, value: await repository.platform() });
    } catch (e) {
      w.setError(e.message);
    }
  }
  async function reload() {
    await w.reload();
  }
  const components = {
    overview: Overview,
    myProfile: PersonalPreferences,
    products: Products,
    properties: PropertyManagement,
    stock: Stock,
    purchases: Procurement,
    reports: Reports,
    backup: BackupRestore,
    legacyExport: LegacyExport,
    sales: Sales,
    communication: StoreCommunication,
    vouchers: EmployeeVouchers,
    team: Team,
    finance: Finance,
    expenses: Expenses,
    cash: CashPage,
    settings: Settings,
    appearance: AppearanceAccessibility,
    website: WebsiteSettings,
    recruitment: Recruitment,
    menus: Menus,
    files: Files,
    businesses: Businesses,
    platform: Platform,
    platformEstablishments: Platform,
    platformSuggestions: Platform,
    platformPlans: Platform,
    platformBilling: Platform,
    platformUsage: Platform,
    platformPayments: Platform,
    platformNotifications: Platform,
    platformAgenda: Platform,
    platformDevelopers: Platform,
    platformTransport: Platform,
    transport: TransportWorkspace,
    quality: QualityManagement,
    services: BarbershopWorkspace,
    loyalty: BarbershopLoyalty,
  };
  const visiblePages = pages.filter(([id]) => member.role !== "seller" || (id !== "overview" && sellerPageAllowed(member, id)));
  const effectivePage = visiblePages.some(([key]) => key === page) ? page : member.role === "seller" ? (visiblePages[0]?.[0] || "overview") : "overview";
  const navigationPages = sellerMode
    ? visiblePages.flatMap(([id, Icon]) => id === "sales" ? [["sellerSale", Icon], ["sellerHistory", Icon]] : [[id, Icon]])
    : visiblePages;
  const navigationCurrent = sellerMode && effectivePage === "sales"
    ? sellerSection === "history" ? "sellerHistory" : "sellerSale"
    : effectivePage;
  function navigateWorkspace(id) {
    if (sellerMode) setSellerVoiceOpen(false);
    if (sellerMode && (id === "sellerSale" || id === "sellerHistory")) {
      setSellerVoiceOpen(false);
      setSellerSaleStep(0);
      setSellerSection(id === "sellerHistory" ? "history" : "sale");
      setSellerVisit(n => n + 1);
      navigateFromCurrentPage("sales");
    } else {
      navigateFromCurrentPage(id);
    }
  }
  return (
    <WorkspaceAppInstallProvider key={workspaceContextKey} role={sellerMode ? "seller" : member.role === "owner" && !w.user.platformAdmin ? "adm" : ""} tenant={w.tenantId} name={w.tenant.name} store={w.tenant.loginPath}>
    <PanelBackContext.Provider value={backRegistry.register}>
      <div
        className="min-h-screen lg:flex"
        data-help-app
        data-company-theme={!!w.tenantId || undefined}
        data-card-colors={w.tenantId ? cardAppearance.ids : undefined}
        data-company-dark={w.tenantId && theme === "dark" || undefined}
        style={w.tenantId ? { ...companyAppearance(activeCompanyColors.background, activeCompanyColors.accent,
          appData?.settings?.fontFamily), ...cardAppearance.style } : undefined}
      >
        <SkipToContent target="workspace-content" />
        {!sellerMode && <SidebarBackdrop open={mobile} onClose={()=>setMobile(false)}/>}
        <aside className={sellerMode ? "hidden" : sidebarPanelClass(mobile, sidebarCollapsed)} aria-label={t("sidebar.groups.workspace")}>
          <div className={`mb-3 flex items-center gap-2 py-2 ${compactSidebar ? "flex-col justify-center" : "justify-between px-2"}`}>
            {compactSidebar ? <span className="text-2xl font-bold tracking-tight text-brand" title={t("brand")} aria-label={t("brand")}>◉</span> : (
              <CompanyLogo key={w.tenantId + ":" + (appData?.settings?.logoId || "")} tenantId={w.tenantId} settings={appData?.settings}/>
            )}
            <SidebarToggle collapsed={sidebarCollapsed} onToggle={()=>setSidebarCollapsed(v=>!v)} onClose={()=>setMobile(false)}/>
          </div>
          {w.user.platformAdmin && <button type="button" title={t("sidebar.backToPlatform")} aria-label={t("sidebar.backToPlatform")} className="mb-3 flex items-center gap-2 rounded-xl bg-emerald-800 px-3 py-2 text-sm text-white" onClick={() => requestStudioNavigation(()=>{globalThis.dispatchEvent?.(new CustomEvent("orbita:stop-voice"));setSimulationUid("");setStandalonePlatformPage("platform");setMobile(false);})}><ArrowLeft size={18}/><span className={compactSidebar ? "sr-only" : ""}>{t("sidebar.backToPlatform")}</span></button>}
          {!compactSidebar && <UserProfilePhoto user={w.user} />}
          {!compactSidebar && <div className="my-5 rounded-xl bg-mist p-3" data-help-workspace>
            <p className="mb-2 text-xs text-slate-400 dark:text-slate-400">
              {w.user.platformAdmin ? t("sidebar.simulationOwner") : t("workspace")}
            </p>
            <select
              id="workspace-selector"
              name="workspace"
              aria-label={t("workspace")}
              disabled={w.busy}
              value={w.tenantId}
              onChange={(e) => {
                w.setTenantId(e.target.value);
                setPage("overview");
              }}
            >
              {w.tenants.filter(x => !w.user.platformAdmin || x.member.role === "owner").map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-brand">
              {t("plans." + w.tenant.plan)} · {t("roles." + member.role)}
            </p>
          </div>}
          {!compactSidebar && <div className="mb-3 rounded-xl border border-slate-200 bg-mist px-3 py-2 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-300">
            <span className="font-semibold">{t("sidebar.segments")}:</span>{" "}
            {segmentNames.length ? segmentNames.join(", ") : t("sidebar.general")}
          </div>}
          <nav aria-label={t("sidebar.groups.workspace")}>
            {groupSidebarPages(visiblePages, "workspace").map((group,i)=><SidebarSection key={group.id} title={t("sidebar.groups."+group.id)} compact={compactSidebar} first={i===0}>
              {group.pages.map(([key, Icon]) => (
              <button key={key}
                onClick={() => {
                  setSaleContext(null);
                  navigate(key);
                  setMobile(false);
                }}
                title={workspacePageLabel(key, t, navigationLanguage)}
                aria-label={workspacePageLabel(key, t, navigationLanguage)}
                aria-current={effectivePage === key ? "page" : undefined}
                className={`flex w-full items-center rounded-xl py-2 text-sm ${compactSidebar ? "justify-center px-2" : "gap-3 px-3"} ${effectivePage === key ? "bg-brand text-mist font-semibold" : "text-slate-500 hover:bg-black/5 dark:hover:bg-white/5"}` }
              >
                <Icon size={18} className="shrink-0" />
                <span className={compactSidebar ? "sr-only" : ""}>{workspacePageLabel(key, t, navigationLanguage)}</span>
              </button>
            ))}</SidebarSection>)}
            {member.role !== "seller" && <SidebarSection title={t("sidebar.groups.ecosystem")} compact={compactSidebar}>
            {isFirebase && !w.user.orbitaEmployee && member.role !== "seller" && <a title={t("access.developer.title")} href="/#/desenvolvedores/portal" className={`flex w-full items-center rounded-xl py-2 text-sm font-semibold text-violet-700 hover:bg-mist dark:text-violet-300 ${compactSidebar ? "justify-center px-2" : "gap-3 px-3"}`}><span aria-hidden="true" className="shrink-0 font-mono">&lt;/&gt;</span><span className={compactSidebar ? "sr-only" : ""}>{t("access.developer.title")}</span></a>}
            {(isFirebase || isMirror) && !w.user.orbitaEmployee && member.role !== "seller" && <a title={t("sidebar.partnerArea")} aria-label={t("sidebar.partnerArea")} href={partnerAccess.enrolled ? "/#/parceiros/portal" : "/#/parceiros"} className={`flex w-full items-center rounded-xl py-2 text-sm font-semibold text-emerald-700 hover:bg-mist dark:text-emerald-300 ${compactSidebar ? "justify-center px-2" : "gap-3 px-3"}`}><Award size={18} className="shrink-0" /><span className={compactSidebar ? "sr-only" : ""}>{partnerAccess.status === "loading" ? t("sidebar.checkingPartner") : partnerAccess.enrolled ? t("sidebar.accessPartner") : t("sidebar.knowPartner")}</span></a>}
            {member.role !== "seller" && <a title={t("sidebar.sponsor")} aria-label={t("sidebar.sponsor")} href="/#/patrocinador" className={`flex w-full items-center rounded-xl py-2 text-sm font-semibold text-cyan-700 hover:bg-mist dark:text-cyan-300 ${compactSidebar ? "justify-center px-2" : "gap-3 px-3"}`}><ShieldCheck size={18} className="shrink-0" /><span className={compactSidebar ? "sr-only" : ""}>{t("sidebar.sponsor")}</span></a>}
            {member.role !== "seller" && <a title={t("sidebar.support")} aria-label={t("sidebar.support")} href={`/#/suporte?tenantId=${encodeURIComponent(w.tenantId)}`} className={`flex w-full items-center rounded-xl py-2 text-sm text-slate-500 hover:bg-mist dark:text-slate-300 ${compactSidebar ? "justify-center px-2" : "gap-3 px-3"}`}><Contact size={18} className="shrink-0" /><span className={compactSidebar ? "sr-only" : ""}>{t("sidebar.support")}</span></a>}
            </SidebarSection>}
          </nav>
          <div className="mt-auto pt-3">
            {!compactSidebar && !isFirebase && !isMirror &&
              !sharedLocal &&
              import.meta.env.VITE_ENABLE_DEMO_SWITCHER === "true" && (
                <DemoSessionSwitch
                  key={
                    appData?.employees
                      ?.map((e) => e.uid + e.name + e.active)
                      .join(",") || w.user.uid
                  }
                  user={w.user}
                  onError={w.setError}
                  busy={w.busy}
                />
              )}
            {!compactSidebar && <SidebarSection title={t("sidebar.groups.help")}>
              <HelpTour key={effectivePage + ":" + w.tenantId} page={effectivePage} tenantId={w.tenantId} disabled={!appData || w.busy} onStart={()=>setMobile(false)}/>
            </SidebarSection>}
            {member.role === "owner" && !w.user.platformAdmin && <SidebarSection title={t("workspaceInstall.title")} compact={compactSidebar}><WorkspaceAppActions compact={compactSidebar}/></SidebarSection>}
            <SidebarSection title={t("sidebar.groups.preferences")} compact={compactSidebar}>
              <Preferences theme={theme} toggleTheme={toggleTheme} compact={compactSidebar}/>
              <SidebarMeta compact={compactSidebar}/>
              {!compactSidebar && <p className="truncate px-2 text-xs text-slate-500 dark:text-slate-400">{w.user.email || w.user.username || w.user.phone}</p>}
            </SidebarSection>
            <button
              type="button"
              onClick={() => requestStudioNavigation(()=>repository.logout())}
              className={`mt-4 flex w-full items-center rounded-xl border border-red-200 bg-red-50 py-3 text-left text-sm font-semibold text-red-700 transition hover:border-red-300 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300 dark:hover:border-red-800 dark:hover:bg-red-950 ${compactSidebar ? "justify-center px-2" : "gap-3 px-3"}`} title={t("logout")} aria-label={t("logout")}
            >
              <LogOut size={18} className="shrink-0" />
              <span className={compactSidebar ? "sr-only" : ""}>{t("logout")}</span>
            </button>
          </div>
        </aside>
        {sellerMode && sellerMenuOpen && <div className="fixed inset-0 z-50 bg-black/50" onClick={()=>setSellerMenuOpen(false)}>
          <aside role="dialog" aria-modal="true" aria-label={t("sidebar.sellerMenu")} className="absolute inset-y-0 left-0 flex w-[min(18rem,calc(100vw-2rem))] flex-col overflow-y-auto overscroll-contain border-r border-current/15 bg-surface p-4 shadow-xl" onClick={e=>e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between gap-2"><b className="text-brand">{t("sidebar.sellerMenu")}</b><button type="button" className="grid size-9 shrink-0 place-items-center rounded-lg border border-current/15" onClick={()=>setSellerMenuOpen(false)} aria-label={t("closeMenu")}><ChevronLeft size={18}/></button></div>
            <SidebarSection title={t("sidebar.groups.seller")} first>
            {[["sale",t("sellerHeaderUX.sale"),ShoppingBag],["history",t("sidebar.sellerHistory"),Activity],["communication",t("sidebar.communication"),Contact]].filter(([key]) => key === "communication" ? hasModule("communication") : hasModule("sales")).map(([key,label,Icon]) => {
              const active = key === "communication" ? effectivePage === "communication" : effectivePage === "sales" && sellerSection === key;
              return <button key={key} type="button" aria-current={active ? "page" : undefined} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm ${active ? "bg-brand/10 font-semibold text-brand" : "hover:bg-mist"}`}
                onClick={() => { setSellerVoiceOpen(false); setSellerSaleStep(0); if (key !== "communication") { setSellerSection(key); setSellerVisit(n => n + 1); } setSellerMenuOpen(false); navigate(key === "communication" ? "communication" : "sales"); }}><Icon size={18} className="shrink-0"/>{label}</button>;
            })}
            </SidebarSection>
            <div className="mt-auto pt-3">
              <SidebarSection title={t("workspaceInstall.title")}><WorkspaceAppActions/></SidebarSection>
              <SidebarSection title={t("sidebar.groups.preferences")}>
                <button type="button" onClick={toggleTheme} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm hover:bg-mist">{theme === "dark" ? <Sun size={18}/> : <Moon size={18}/>} {t(theme === "dark" ? "appearance.light" : "appearance.dark")}</button>
                <SidebarMeta/>
              </SidebarSection>
              <button type="button" className="mt-3 flex w-full items-center gap-3 rounded-xl border border-red-500/30 px-3 py-2.5 text-left text-sm text-red-700 dark:text-red-300" onClick={()=>repository.logout()}><LogOut size={18}/>{t("logout")}</button>
            </div>
          </aside>
        </div>}
        <main className={"min-w-0 flex-1" + (sellerMode && effectivePage === "sales" && sellerSection === "sale" ? " seller-pos-screen" : "")}>
          <MobileWorkspaceBar title={sellerMode ? workspacePageLabel(navigationCurrent, t, navigationLanguage) : workspacePageLabel(effectivePage, t, navigationLanguage)}
            menuLabel={t(sellerMode ? "sidebar.sellerMenu" : "menu")} menuOpen={sellerMode ? sellerMenuOpen : mobile}
            onMenu={() => sellerMode ? setSellerMenuOpen(true) : setMobile(!mobile)}
            onBack={!sellerMode && (backRegistry.back || shortcutReturn?.destination === page) ? goBack : undefined} backDisabled={w.busy}/>
          <header
            data-help-header
            className={"orbita-workspace-header relative lg:sticky lg:top-0 z-10 flex min-w-0 flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-700 bg-surface px-3 py-2 lg:px-6"}
          >
            {sellerMode && <div className="flex w-full flex-wrap items-center gap-2 sm:gap-3">
              <div className="mr-auto flex min-w-0 grow basis-auto items-center gap-2">
                <button type="button" aria-label="Ir para Tela de Venda" title="Tela de Venda"
                  onClick={() => { if (hasModule("sales") && (effectivePage !== "sales" || sellerSection !== "sale")) navigateWorkspace("sellerSale"); }}>
                  <CompanyLogo key={w.tenantId + ":" + (appData?.settings?.logoId || "")} tenantId={w.tenantId} settings={appData?.settings} compact />
                </button>
                <nav aria-label="Caminho da venda" className="flex min-w-0 flex-wrap items-center gap-x-2">
                  <h1 className="break-words text-lg font-semibold">
                    <button type="button" onClick={() => { if (hasModule("sales") && (effectivePage !== "sales" || sellerSection !== "sale")) navigateWorkspace("sellerSale"); }}>
                      {appData?.settings?.name || w.tenant.name || t("brand")}
                    </button>
                  </h1>
                  <span className="text-sm text-slate-600 dark:text-slate-300">›</span>
                  {effectivePage === "communication" ? <span>{t("sellerHeaderUX.communication")}</span> : <>
                    {sellerSection === "history" || sellerSaleStep > 0 || editingSaleName ?
                      <button type="button" className="text-sm underline" onClick={() => navigateWorkspace("sellerSale")}>{t("sellerHeaderUX.sale")}</button>
                      : <span className="text-sm" aria-current="page">{t("sellerHeaderUX.sale")}</span>}
                    {sellerSection === "history" && <>
                      <span>›</span>
                      {saleTrail.length ? <button type="button" className="text-sm underline" onClick={() => navigateWorkspace("sellerHistory")}>{t("sellerHeaderUX.history")}</button>
                        : <span className="text-sm" aria-current="page">{t("sellerHeaderUX.history")}</span>}
                      {saleTrail.map((item, i) => <span key={i} className="flex items-center gap-2 text-sm"><span>›</span>
                        {item.navigate ? <button type="button" className="underline" onClick={item.navigate}>{item.label}</button> : <b aria-current="page">{item.label}</b>}
                      </span>)}
                    </>}
                    {sellerSection === "sale" && sellerSaleStep > 0 && <><span>›</span><span>{sellerSaleStep === 1 ? t("sellerHeaderUX.payment") : t("sellerHeaderUX.confirm")}</span></>}
                    {sellerSection === "sale" && editingSaleName && <><span>›</span><b>{t("sellerHeaderUX.editing")} {editingSaleName}</b></>}
                  </>}
                </nav>
              </div>
              <div className="shrink-0"><WorkspaceNavigator headerOnly pages={navigationPages} current={navigationCurrent} onNavigate={navigateWorkspace} /></div>
              <div className="flex min-w-0 flex-wrap items-center gap-2 lg:ml-auto lg:justify-end">
              {effectivePage === "sales" && sellerSection === "sale" && <button type="button" data-voice-trigger aria-expanded={sellerVoiceOpen}
                onClick={() => setSellerVoiceOpen(open => !open)} className="flex items-center gap-1.5 rounded-xl border border-cyan-500/40 px-3 py-2 text-sm font-semibold">
                <Bot size={19}/> <span>Órbit por voz</span>
              </button>}
              <button type="button" aria-label="Mais ferramentas" aria-expanded={headerToolsOpen} aria-controls="seller-header-tools"
                onClick={() => setHeaderToolsOpen(open => !open)} className="grid size-10 shrink-0 place-items-center rounded-xl border border-current/20 lg:hidden"><Ellipsis size={20}/></button>
              <SellerCalculatorTools key={"seller-calculator:" + workspaceContextKey} products={appData?.products}
                settings={appData?.settings} onOpen={() => setSellerVoiceOpen(false)} />
              <ConnectionStatus key={"connection-status:" + workspaceContextKey} sync={w.syncStatus} tenantId={w.tenantId} firebase={isFirebase} catalog={catalogConnectionControls} />
              <div id="seller-header-tools" className={(headerToolsOpen ? "flex " : "hidden ") + "basis-full min-w-0 flex-wrap items-center gap-2 lg:flex lg:basis-auto"}>
              <StorageStatus userId={w.user?.uid} />
              <div className="min-w-0 max-w-full"><SessionGreeting user={w.user} member={member} showPhoto={false} /></div>
              <PosInfo page={navigationCurrent} saleStep={effectivePage === "sales" ? sellerSaleStep : 0} />
              <button type="button" onClick={toggleTheme} aria-label={t(theme === "dark" ? "appearance.light" : "appearance.dark")}
                title={t(theme === "dark" ? "appearance.light" : "appearance.dark")}
                className="grid size-10 shrink-0 place-items-center rounded-xl border border-slate-400/40">
                {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
              </button>
              <button type="button" aria-label={t("sidebar.sellerMenu")} aria-expanded={sellerMenuOpen}
                className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-400/40 lg:flex"
                onClick={() => setSellerMenuOpen(true)}><Menu size={20}/></button>
              </div>
              </div>
            </div>}
            {!sellerMode && <div className="hidden min-w-0 flex-1 items-center gap-2 lg:flex">
              {!sellerMode && (backRegistry.back || shortcutReturn?.destination === page) && (
                <button
                  type="button"
                  aria-label={t("header.backLabel")}
                  title={t("header.back")}
                  onClick={goBack}
                  disabled={w.busy}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 sm:h-auto sm:w-auto sm:gap-2 sm:px-3 sm:py-2"
                >
                  <ArrowLeft size={18} />
                  <span className="hidden sm:inline">{t("header.back")}</span>
                </button>
              )}
              {!sellerMode && <span className="min-w-0 truncate text-xs text-slate-500 dark:text-slate-300 sm:text-sm">
                <span className="hidden sm:inline">{t("workspace")} / </span>
                <b className="font-medium text-ink">{workspacePageLabel(effectivePage, t, navigationLanguage)}</b>
              </span>}
            </div>}
            {!sellerMode && <WorkspaceNavigator headerOnly pages={navigationPages} current={navigationCurrent} onNavigate={navigateWorkspace} />}
            {!sellerMode && <>
                {effectivePage === "products" && <button type="button" data-voice-trigger
                  aria-expanded={["compact", "expanded"].includes(productVoiceState.view)}
                  onClick={() => dispatchProductVoice("restore")}
                  className="flex items-center gap-1.5 rounded-xl border border-cyan-500/40 px-3 py-2 text-sm font-semibold disabled:opacity-60">
                  <Bot size={19}/> <span>Órbit por voz</span>
                </button>}
                <ConnectionStatus key={"connection-status:" + workspaceContextKey} sync={w.syncStatus} tenantId={w.tenantId} firebase={isFirebase} catalog={catalogConnectionControls} />
                <button type="button" aria-label="Mais ferramentas" aria-expanded={headerToolsOpen} aria-controls="owner-header-tools"
                  onClick={() => setHeaderToolsOpen(open => !open)} className="ml-auto grid size-10 shrink-0 place-items-center rounded-xl border border-current/20 lg:hidden"><Ellipsis size={20}/></button>
              <div id="owner-header-tools" className={(headerToolsOpen ? "flex " : "hidden ") + "basis-full min-w-0 flex-wrap items-center gap-2 border-t border-current/10 pt-2 lg:flex lg:border-0 lg:pt-0 xl:basis-auto"}>
                <StorageStatus userId={w.user?.uid} />
                <PosInfo page={navigationCurrent} />
                <div className="min-w-0 max-w-full lg:max-w-48">
                  <SessionGreeting user={w.user} member={member} showPhoto={compactSidebar} />
                </div>
                {!sellerMode && <NotificationControls user={w.user} tenantId={w.tenantId} />}
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={t(theme === "dark" ? "appearance.light" : "appearance.dark")}
                  title={theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 sm:h-auto sm:w-auto sm:p-2"
                >
                  {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
                </button>
                <button
                  type="button"
                  disabled={w.busy}
                  onClick={reload}
                  aria-label={t("refresh")}
                  title={t("refresh")}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 sm:h-auto sm:w-auto sm:p-2"
                >
                  <RefreshCw size={17} />
                </button>
              </div>
            </>}
          </header>
          <div id="workspace-content" tabIndex={-1} className="w-full scroll-mt-24 p-4 lg:p-6">
            {!isFirebase && !isMirror && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
                <span>
                  {sharedLocal
                    ? "Desenvolvimento local • Contas e dados compartilhados neste computador. Arquivos neste navegador. Sem Firebase."
                    : t("demoNotice")}
                </span>
                {!sharedLocal && (
                  <button
                    className="underline"
                    onClick={() => {
                      if (confirm(t("demoResetConfirm"))) repository.reset();
                    }}
                  >
                    {t("demoReset")}
                  </button>
                )}
              </div>
            )}
            {!sellerMode && showOrbitWelcome && <OrbitWelcome onDismiss={dismissOrbitWelcome} onRestartTour={() => { dismissOrbitWelcome(); document.querySelector("[data-help-tour-trigger]")?.click(); }} onOpenWebsite={() => { dismissOrbitWelcome(); navigate("website"); }} />}
            {!sellerMode && <div
              className="mb-8 flex items-end justify-between"
              data-help-title
            >
              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-widest text-brand">
                  {w.tenant.name}
                </p>
                <h1 className="text-3xl font-semibold tracking-tight">
                  {t("nav." + page)}
                </h1>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-300">
                  {t("subtitle." + page)}
                </p>
              </div>
              <span className="hidden rounded-full border border-slate-200 dark:border-slate-700 bg-surface px-3 py-1.5 text-xs text-slate-500 dark:text-slate-300 sm:block">
                {new Date().toLocaleDateString("pt-BR", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </span>
            </div>}
            {feedback && (
              <div
                role={feedback.kind === "error" ? "alert" : "status"}
                aria-live={feedback.kind === "error" ? "assertive" : "polite"}
                className={`fixed left-3 right-3 top-16 z-[100] mx-auto flex max-w-2xl items-start justify-between gap-4 rounded-xl border p-4 text-sm shadow-xl sm:left-auto sm:right-6 ${feedback.kind === "error" ? "border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200" : "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100"}`}
              >
                <span className="min-w-0 break-words">{feedback.text}</span>
                <button type="button" className="shrink-0 rounded-lg px-3 py-2 font-semibold underline focus-visible:outline focus-visible:outline-2" onClick={() => {
                  w.setNotice(null);
                  w.setError("");
                  const normalize = (value) => String(value || "").replace(/fechar/gi, "").replace(/\s+/g, " ").trim().toLocaleLowerCase("pt-BR");
                  const target = normalize(feedback.text);
                  document.querySelectorAll('[role="alert"], [role="status"]').forEach((node) => {
                    if (node !== document.activeElement && normalize(node.textContent).includes(target)) node.hidden = true;
                  });
                  window.dispatchEvent(new CustomEvent("orbita:feedback-dismiss", { detail: { text: feedback.text } }));
                }}>
                  {t("close")}
                </button>
              </div>
            )}
            {!sellerMode && w.error && (
              <div
                role="alert"
                className="mb-5 rounded-xl bg-red-50 dark:bg-red-950 p-4 text-sm text-red-700 dark:text-red-300"
              >
                {w.error}
                <button
                  className="ml-4 underline"
                  onClick={() => w.setError("")}
                >
                  {t("close")}
                </button>
              </div>
            )}
            {!sellerMode && w.notice && (
              <div
                role="status"
                className="mb-5 rounded-xl border border-current/15 bg-surface p-4 text-sm text-ink"
              >
                {t(w.notice.key, w.notice.values)}
                <button
                  className="ml-3 underline"
                  onClick={() => w.setNotice(null)}
                >
                  {t("close")}
                </button>
              </div>
            )}
            <div data-help-content>
              {[
                ...new Set([...visitedPages, effectivePage]),
              ].filter((pageKey) => pageKey === effectivePage || visiblePages.some(([visibleKey]) => visibleKey === pageKey))
                .map((pageKey) => {
                  const isActive = pageKey === effectivePage;
                  // The local director studio needs no tenant data and must release media on navigation.
                  if (pageKey === "recruitment" && !isActive) return null;
                  if (pageKey === "platformStudio") return isActive && w.user.platformAdmin ? (
                    <section key={pageKey} data-page-view={pageKey}>
                      <PageLoadBoundary pageName={pageKey} onReturn={() => navigate("platform")}>
                        <Suspense fallback={<Card>{t("loading")}</Card>}><OrbitStudio user={w.user} /></Suspense>
                      </PageLoadBoundary>
                    </section>
                  ) : null;
                  const snapshotKey = `${w.user.uid}:${w.tenantId}:${pageKey}`;
                  const viewData = isActive ? (w.data || pageSnapshots[snapshotKey]) : pageSnapshots[snapshotKey];
                  if (!viewData) {
                    return isActive ? (
                      <section key={pageKey} aria-live="polite">
                        <Card><span role="status">{w.pageLoading ? "Carregando dados desta tela…" : w.error || "Dados desta tela indisponíveis."}</span>
                          {!w.pageLoading && <button type="button" className="mt-3 underline" onClick={() => window.location.reload()}>Tentar novamente</button>}</Card>
                      </section>
                    ) : null;
                  }
                  const Page = components[pageKey];
                  const viewProps = { ...props, data: viewData };
                  return (
                    <section
                      key={pageKey}
                      data-page-view={pageKey}
                      aria-hidden={!isActive}
                      style={{ display: isActive ? undefined : "none" }}
                    >
                      <PanelBackContext.Provider value={isActive ? backRegistry.register : null}>
                        <PageLoadBoundary
                          pageName={pageKey}
                          key={w.tenantId + ":" + pageKey}
                          onReturn={() => navigate("overview")}
                        >
                          <WorkspaceCardLayout>
                          <Suspense fallback={<Card>{t("loading")}</Card>}>
                            {Page ? (
                              <Page
                                section={pageKey === "platform" ? "overview" : pageKey.replace("platform", "").toLowerCase()}
                                key={
                                  pageKey === "recruitment" ? "recruitment:" + workspaceContextKey :
                                  w.tenantId +
                                  ":" +
                                  (pageKey === "sales"
                                    ? (sellerMode ? sellerSection + ":" + sellerVisit : saleContext?.token || "default")
                                    : pageKey)
                                }
                                {...viewProps}
                              />
                            ) : pageKey === "usage" ? (
                              <Usage {...viewProps} platform={platform} loadPlatform={loadPlatform} />
                            ) : (
                              <Contacts
                                key={w.tenantId + ":" + pageKey}
                                {...viewProps}
                                type={pageKey === "customers" ? "customer" : "supplier"}
                              />
                            )}
                          </Suspense>
                          </WorkspaceCardLayout>
                        </PageLoadBoundary>
                      </PanelBackContext.Provider>
                    </section>
                  );
                })}
            </div>
          </div>
          {supportReporter}
          {!sellerMode && <footer className="border-t border-slate-200 dark:border-slate-700 px-6 py-5 text-center text-xs leading-6 text-slate-500 dark:text-slate-400 lg:px-10">
            <p className="font-medium">Ambiente em fase de desenvolvimento por Yuri Takeo Miyazaki.</p>
            <p>
              Contato: <a className="underline" href="https://wa.me/5527988792730" target="_blank" rel="noreferrer">WhatsApp +55 (27) 9 8879-2730</a>
              {" "}·{" "}
              <a className="underline" href="tel:+5527988792730">Ligação</a>
            </p>
            <p>Previsão de lançamento: 01/01/2027.</p>
            <p className="mt-1"><AppVersion /></p>
          </footer>}
        </main>
      </div>
      {pendingVoiceNavigation && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/70 p-4" role="presentation">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="voice-navigation-title"
            aria-describedby="voice-navigation-description"
            className="w-full max-w-lg rounded-2xl border border-cyan-300 bg-surface p-5 text-ink shadow-2xl dark:border-cyan-800 dark:bg-slate-900 dark:text-slate-100"
          >
            <h2 id="voice-navigation-title" className="text-lg font-bold">O Órbit está usando o microfone</h2>
            <p id="voice-navigation-description" className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Escolha o que fazer antes de abrir outra página. Você pode fechar a escuta e navegar, continuar com o microfone aberto ou cancelar e permanecer nesta página.
            </p>
            <div className="mt-5 grid gap-2 sm:grid-cols-1">
              <Button
                type="button"
                onClick={() => {
                  const next = pendingVoiceNavigation;
                  setPendingVoiceNavigation(null);
                  closeVoiceNavigationRef.current = next;
                  if (activeVoiceInstancesRef.current.size === 0) {
                    closeVoiceNavigationRef.current = null;
                    commitPendingVoiceNavigation(next);
                    return;
                  }
                  globalThis.dispatchEvent?.(new CustomEvent("orbita:stop-voice"));
                }}
              >
                Fechar microfone e navegar
              </Button>
              <Button
                type="button"
                secondary
                onClick={() => {
                  const next = pendingVoiceNavigation;
                  setPendingVoiceNavigation(null);
                  commitPendingVoiceNavigation(next);
                }}
              >
                Navegar mantendo microfone aberto
              </Button>
              <Button type="button" secondary onClick={() => { pendingVoiceReturnRef.current = null; setPendingVoiceNavigation(null); }}>
                Cancelar e permanecer nesta página
              </Button>
            </div>
          </section>
        </div>
      )}
    </PanelBackContext.Provider>
    </WorkspaceAppInstallProvider>
  );
}


