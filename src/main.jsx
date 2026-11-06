import { PartnerEntryGate } from "./components/PartnerEntryGate";
import { CommercialPlans } from "./pages/CommercialPlans";
import { PartnerPortal } from "./pages/PartnerPortal";
import { PartnerLanding } from "./pages/PartnerLanding";
import { isFirebase } from "./infrastructure/firebase";
import { PartnerLab } from "./pages/PartnerLab";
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
    const update = () => setRoute(currentRoute());
    window.addEventListener("hashchange", update);
    window.addEventListener("popstate", update);
    return () => {
      window.removeEventListener("hashchange", update);
      window.removeEventListener("popstate", update);
    };
  }, []);

  const partnerPath = route === "parceiros" || route.startsWith("parceiros/");
  if (import.meta.env.DEV && window.location.pathname === "/teste-comissoes") return <PartnerLab />;
  if (isFirebase && route === "parceiros") return <PartnerLanding />;
  if (isFirebase && partnerPath) return <PartnerPortal />;
  if (isFirebase && route === "planos") return <CommercialPlans />;
  return <PartnerEntryGate><App /></PartnerEntryGate>;
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode><Root /></React.StrictMode>,
);
