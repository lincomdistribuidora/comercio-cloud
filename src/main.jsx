import React, { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { FontScaleProvider, FontScaleQuickAccess } from "./components/FontScale";
import "./i18n";
import { isMirror } from "./infrastructure/mirrorSession.js";
import { employeeLoginPath } from "./domain/employeeAccess.js";
import { DEV_INSTALL_WORKER, devInstallScope } from "./domain/workspaceInstall.js";
import { isFirebase } from "./infrastructure/firebase";
import { PartnerLab } from "./pages/PartnerLab";
import { BillingLab } from "./pages/BillingLab";
import { installClientErrorCapture } from "./observability/clientErrors";

const PartnerEntryGate = lazy(() => import("./components/PartnerEntryGate").then(module => ({ default: module.PartnerEntryGate })));
const CommercialPlans = lazy(() => import("./pages/CommercialPlans").then(module => ({ default: module.CommercialPlans })));
const PartnerPortal = lazy(() => import("./pages/PartnerPortal").then(module => ({ default: module.PartnerPortal })));
const PublicPartnerCatalog = lazy(() => import("./pages/PublicPartnerCatalog").then(module => ({ default: module.PublicPartnerCatalog })));
const DeveloperLanding = lazy(() => import("./pages/DeveloperLanding").then(module => ({ default: module.DeveloperLanding })));
const PartnerLanding = lazy(() => import("./pages/PartnerLanding").then(module => ({ default: module.PartnerLanding })));
const SponsorPage = lazy(() => import("./pages/SponsorPage").then(module => ({ default: module.SponsorPage })));
const Support = lazy(() => import("./pages/Support").then(module => ({ default: module.Support })));
const Updates = lazy(() => import("./pages/Updates").then(module => ({ default: module.Updates })));
const WorkspaceEntry = lazy(() => import("./components/WorkspaceEntry").then(module => ({ default: module.WorkspaceEntry })));
const App = lazy(() => import("./App"));

installClientErrorCapture();

function currentRoute() {
  const hash = window.location.hash.replace(/^#\/?/, "").split("?")[0];
  return hash || window.location.pathname.replace(/^\/+|\/+$/g, "") || "home";
}

/** Mantém as rotas da aplicação sincronizadas com navegação por hash e histórico. */
function Root() {
  const loadingScreen = <div className="grid min-h-screen place-items-center text-sm text-slate-500" role="status">Carregando Órbita…</div>;
  const [route, setRoute] = useState(currentRoute);
  const [routeRevision, setRouteRevision] = useState(0);
  useEffect(() => {
    const update = () => {
      const nextRoute = currentRoute();
      setRoute(nextRoute);
      setRouteRevision(revision => revision + 1);
      if (nextRoute === "parceiros" || nextRoute.startsWith("parceiros/") || nextRoute.startsWith("desenvolvedores")) {
        window.scrollTo({ top: 0, left: 0 });
      }
    };
    window.addEventListener("hashchange", update);
    window.addEventListener("popstate", update);
    return () => {
      window.removeEventListener("hashchange", update);
      window.removeEventListener("popstate", update);
    };
  }, []);

  const partnerPath = route === "parceiros" || route.startsWith("parceiros/");
  if (import.meta.env.DEV && window.location.pathname === "/teste-comissoes") return <PartnerLab />;
  if (import.meta.env.DEV && window.location.pathname === "/teste-cobrancas") return <BillingLab />;
  if (route === "atualizacoes") return <Suspense fallback={loadingScreen}><Updates /></Suspense>;
  if (isFirebase && route === "suporte") return <Suspense fallback={loadingScreen}><Support /></Suspense>;
  if (isFirebase && route === "parceiros") return <Suspense fallback={loadingScreen}><PartnerLanding /></Suspense>;
  if (isFirebase && route.startsWith("parceiros/catalogo/")) return <Suspense fallback={loadingScreen}><PublicPartnerCatalog /></Suspense>;
  if (isFirebase && (route === "patrocinador" || route.startsWith("patrocinador/"))) return <Suspense fallback={loadingScreen}><SponsorPage /></Suspense>;
  if (isFirebase && route === "desenvolvedores") return <Suspense fallback={loadingScreen}><DeveloperLanding /></Suspense>;
  if (isFirebase && (route === "desenvolvedores/portal" || route === "desenvolvedores/login")) return <Suspense fallback={loadingScreen}><PartnerPortal key="developer" developer /></Suspense>;
  if (isFirebase && partnerPath) {
    const params = new URLSearchParams(window.location.hash.split("?")[1] || "");
    const developer = params.get("perfil") === "desenvolvedor" || params.has("github_oauth");
    return <Suspense fallback={loadingScreen}><PartnerPortal key={developer ? "developer" : "partner"} developer={developer} /></Suspense>;
  }
  if (isFirebase && route === "planos") return <Suspense fallback={loadingScreen}><CommercialPlans /></Suspense>;
  if (isFirebase && (["login", "register", "administracao/login", "administracao/portal"].includes(route) || employeeLoginPath(route))) {
    return <Suspense fallback={loadingScreen}><WorkspaceEntry key={route + ":" + routeRevision} route={route}><App /></WorkspaceEntry></Suspense>;
  }
  return <Suspense fallback={loadingScreen}><PartnerEntryGate><App /></PartnerEntryGate></Suspense>;
}


window.__orbitaInstallPrompt = null;
window.__orbitaInstallPromptManifest = null;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  window.__orbitaInstallPrompt = event;
  window.__orbitaInstallPromptManifest = document.querySelector('link[rel="manifest"]')?.getAttribute("href") || null;
  window.dispatchEvent(new Event("orbita-install-prompt-ready"));
});
window.addEventListener("appinstalled", () => {
  window.__orbitaInstallPrompt = null;
  window.__orbitaInstallPromptManifest = null;
  window.dispatchEvent(new Event("orbita-app-installed"));
});

function renderApplication() {
  createRoot(document.getElementById("root")).render(
    <React.StrictMode><FontScaleProvider><Root /><FontScaleQuickAccess /></FontScaleProvider></React.StrictMode>,
  );
}
if (!isMirror) renderApplication();
else document.getElementById("root").textContent="Retorne ao espelho pela administração.";

// O service worker disponibiliza o shell estático da aplicação após a primeira visita.
// Dados comerciais, autenticação e chamadas Firebase permanecem fora do cache.
if (!isMirror && import.meta.env.PROD && (import.meta.env.VITE_USE_EMULATORS !== "true" || import.meta.env.VITE_ENABLE_OFFLINE_SHELL === "true") && "serviceWorker" in navigator) {
  const register = () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // A aplicação continua utilizável mesmo se o navegador bloquear o service worker.
    });
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}


// Local Vite: the dedicated ADM/VENDAS scopes are installable without the
// production offline cache or any interception of JavaScript/Firebase/HMR.
if (!isMirror && import.meta.env.DEV && "serviceWorker" in navigator) {
  const scope = devInstallScope(window.location);
  if (scope) navigator.serviceWorker.register(DEV_INSTALL_WORKER, { scope, updateViaCache: "none" }).catch(() => {});
}
