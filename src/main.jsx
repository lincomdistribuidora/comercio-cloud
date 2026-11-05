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
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {import.meta.env.DEV && window.location.pathname === "/teste-comissoes" ? <PartnerLab /> : isFirebase && window.location.pathname === "/parceiros" ? <PartnerPortal /> : isFirebase && window.location.pathname === "/planos" ? <CommercialPlans /> : <PartnerEntryGate><App /></PartnerEntryGate>}
  </React.StrictMode>,
);
