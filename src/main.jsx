import { PartnerEntryGate } from "./components/PartnerEntryGate";
import { CommercialPlans } from "./pages/CommercialPlans";
import { PartnerPortal } from "./pages/PartnerPortal";
import { PublicPartnerCatalog } from "./pages/PublicPartnerCatalog";
import { PartnerLanding } from "./pages/PartnerLanding";
import { SponsorPage } from "./pages/SponsorPage";
import { isFirebase } from "./infrastructure/firebase";
import { PartnerLab } from "./pages/PartnerLab";
import { BillingLab } from "./pages/BillingLab";
import { Support } from "./pages/Support";
import { Updates } from "./pages/Updates";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./i18n";
import App from "./App";

function currentRoute() {
  const hash = window.location.hash.replace(/^#\/?/, "").split("?")[0];
  return hash || window.location.pathname.replace(/^\/+|\/+$/g, "") || "home";
}

/** Mantém as rotas da aplicação sincronizadas com navegação por hash e histórico. */
function Root() {
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => {
    const update = () => {
      const nextRoute = currentRoute();
      setRoute(nextRoute);
      if (nextRoute === "parceiros" || nextRoute.startsWith("parceiros/")) {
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
  if (route === "atualizacoes") return <Updates />;
  if (isFirebase && route === "suporte") return <Support />;
  if (isFirebase && route === "parceiros") return <PartnerLanding />;
  if (isFirebase && route.startsWith("parceiros/catalogo/")) return <PublicPartnerCatalog />;
  if (isFirebase && (route === "patrocinador" || route.startsWith("patrocinador/"))) return <SponsorPage />;
  if (isFirebase && partnerPath) return <PartnerPortal />;
  if (isFirebase && route === "planos") return <CommercialPlans />;
  return <PartnerEntryGate><App /></PartnerEntryGate>;
}


window.__orbitaInstallPrompt = null;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  window.__orbitaInstallPrompt = event;
  window.dispatchEvent(new Event("orbita-install-prompt-ready"));
});
window.addEventListener("appinstalled", () => {
  window.__orbitaInstallPrompt = null;
  window.dispatchEvent(new Event("orbita-app-installed"));
});

async function renderApplication() {
  // Uma instalação PWA antiga em localhost pode interceptar os módulos do Vite
  // e misturar versões de React durante o desenvolvimento.
  if (import.meta.env.DEV && "serviceWorker" in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      const hadWorker = registrations.length > 0 || Boolean(navigator.serviceWorker.controller);
      if (registrations.length) {
        await Promise.all(registrations.map((registration) => registration.unregister()));
      }
      if ("caches" in window) {
        const names = await caches.keys();
        await Promise.all(names.filter((name) => name.startsWith("orbita-app-shell-")).map((name) => caches.delete(name)));
      }
      const cleanupKey = "orbita:dev-service-worker-cleanup";
      if (hadWorker && !sessionStorage.getItem(cleanupKey)) {
        sessionStorage.setItem(cleanupKey, "done");
        window.location.reload();
        return;
      }
      if (!hadWorker) sessionStorage.removeItem(cleanupKey);
    } catch {
      // A aplicação ainda pode iniciar se o navegador não permitir limpar o service worker.
    }
  }

  createRoot(document.getElementById("root")).render(
    <React.StrictMode><Root /></React.StrictMode>,
  );
}
void renderApplication();

// O service worker disponibiliza o shell estático da aplicação após a primeira visita.
// Dados comerciais, autenticação e chamadas Firebase permanecem fora do cache.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // A aplicação continua utilizável mesmo se o navegador bloquear o service worker.
    });
  });
}
