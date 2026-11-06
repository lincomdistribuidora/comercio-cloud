import { PartnerEntryGate } from "./components/PartnerEntryGate";
import { CommercialPlans } from "./pages/CommercialPlans";
import { PartnerPortal } from "./pages/PartnerPortal";
import { isFirebase } from "./infrastructure/firebase";
import { PartnerLab } from "./pages/PartnerLab";
import React from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./i18n";
import App from "./App";
const hashRoute = window.location.hash.replace(/^#\/?/, "").split(/[/?]/)[0];
const partnerRoute = window.location.pathname === "/parceiros" || hashRoute === "parceiros";
const plansRoute = window.location.pathname === "/planos" || hashRoute === "planos";
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {import.meta.env.DEV && window.location.pathname === "/teste-comissoes" ? <PartnerLab /> : isFirebase && partnerRoute ? <PartnerPortal /> : isFirebase && plansRoute ? <CommercialPlans /> : <PartnerEntryGate><App /></PartnerEntryGate>}
  </React.StrictMode>,
);
