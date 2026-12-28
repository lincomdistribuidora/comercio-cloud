import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { LanguageSelector } from "../components/LanguageSelector";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { Card } from "../components/ui";
import { ArrowUpRight, LayoutDashboard, Users, Package, Wallet, Globe, Home, LifeBuoy } from "lucide-react";

const catalogItems = {
  "cash_sessions": ["Caixa", "Abertura, conferência e fechamento.", Wallet],
  "expenses": ["Despesas", "Controle de gastos e vencimentos.", Wallet],
  "purchases": ["Compras e reposição", "Controle de compras e entradas.", Package],
  "communication": ["Comunicação interna", "Conversas e canais de equipe.", Users],
  "overview": ["publicCatalog.modules.overview.title", "publicCatalog.modules.overview.description", LayoutDashboard],
  "sales": ["publicCatalog.modules.sales.title", "publicCatalog.modules.sales.description", Package],
  "inventory": ["publicCatalog.modules.inventory.title", "publicCatalog.modules.inventory.description", Package],
  "finance": ["publicCatalog.modules.finance.title", "publicCatalog.modules.finance.description", Wallet],
  "customers": ["publicCatalog.modules.customers.title", "publicCatalog.modules.customers.description", Users],
  "website": ["publicCatalog.modules.website.title", "publicCatalog.modules.website.description", Globe],
  "real-estate": ["publicCatalog.modules.realEstate.title", "publicCatalog.modules.realEstate.description", Home],
  "support": ["publicCatalog.modules.support.title", "publicCatalog.modules.support.description", LifeBuoy],
  "products": ["publicCatalog.modules.products.title", "publicCatalog.modules.products.description", Package],
  "stock": ["publicCatalog.modules.stock.title", "publicCatalog.modules.stock.description", Package],
  "suppliers": ["publicCatalog.modules.suppliers.title", "publicCatalog.modules.suppliers.description", Users],
  "team": ["publicCatalog.modules.team.title", "publicCatalog.modules.team.description", Users],
  "reports": ["publicCatalog.modules.reports.title", "publicCatalog.modules.reports.description", LayoutDashboard],
  "menus": ["publicCatalog.modules.menus.title", "publicCatalog.modules.menus.description", Package],
  "employee_vouchers": ["publicCatalog.modules.employeeVouchers.title", "publicCatalog.modules.employeeVouchers.description", Wallet],
  "property_management": ["publicCatalog.modules.propertyManagement.title", "publicCatalog.modules.propertyManagement.description", Home],
  "quality": ["publicCatalog.modules.quality.title", "publicCatalog.modules.quality.description", LayoutDashboard],
};

export function PublicPartnerCatalog() {
  const { t } = useTranslation();
  const code = window.location.hash.split("/").filter(Boolean).at(-1) || "";
  const [remoteState, setRemoteState] = useState(null);
  const catalog = remoteState?.code === code ? remoteState.catalog : null;
  const error = remoteState?.code === code ? remoteState.error : "";
  useEffect(() => {
    let active = true;
    let localData = null;
    if (import.meta.env.DEV) {
      try {
        const local = localStorage.getItem("orbita-partner-catalog:" + code);
        if (local) localData = JSON.parse(local);
      } catch { /* Usa a fonte remota se o cache local estiver inválido. */ }
    }
    if (localData) {
      const timer = window.setTimeout(() => {
        if (active) setRemoteState({ code, catalog: localData.published ? localData : null, error: localData.published ? "" : "publicCatalog.notPublished" });
      }, 0);
      return () => { active = false; window.clearTimeout(timer); };
    }
    httpsCallable(firebase.functions, "partnerPublicCatalog")({ code })
      .then(({ data }) => { if (active) setRemoteState({ code, catalog: data, error: "" }); })
      .catch((reason) => { if (active) setRemoteState({ code, catalog: null, error: reason.message || "Não foi possível abrir este catálogo." }); });
    return () => { active = false; };
  }, [code]);
  const renderedError = error.startsWith("publicCatalog.") ? t(error) : error;
  if (error) return <main className="grid min-h-screen place-items-center bg-slate-50 p-6"><Card><h1 className="text-xl font-semibold">{t("publicCatalog.unavailable")}</h1><p className="mt-2 text-sm text-slate-600">{renderedError}</p><a className="mt-4 inline-flex text-emerald-700 underline" href="/#/parceiros">{t("publicCatalog.knowProgram")}</a></Card></main>;
  if (!catalog) return <main className="grid min-h-screen place-items-center bg-slate-50 p-6"><p role="status">{t("publicCatalog.loading")}</p></main>;
  const whatsapp = catalog.phone ? "https://wa.me/" + catalog.phone.replace(/\D/g, "") + "?text=" + encodeURIComponent(t("publicCatalog.whatsappMessage")) : "";
  return <main className="min-h-screen bg-slate-50 text-slate-900">
    <header className="border-b border-slate-200 bg-white"><div className="mx-auto flex orbita-fluid items-center justify-between gap-4 px-5 py-5"><a href="/#/" className="text-xl font-bold tracking-tight text-emerald-800">◉ Órbita</a><LanguageSelector compact /><span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">{t("publicCatalog.authorizedPartner")}</span></div></header>
    <section className="bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-white"><div className="mx-auto orbita-fluid px-5 py-16 sm:py-24"><p className="text-sm font-semibold uppercase tracking-[.2em] text-emerald-300">{catalog.name} · {t("publicCatalog.partnerSuffix")}</p><h1 className="mt-5 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">{catalog.headline}</h1><p className="mt-5 max-w-2xl text-base leading-7 text-slate-300">{catalog.description}</p>{whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 font-semibold text-slate-950 hover:bg-emerald-300">{t("publicCatalog.contactPartner", { name: catalog.name })} <ArrowUpRight size={18}/></a>}</div></section>
    <section className="mx-auto orbita-fluid px-5 py-14"><div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-widest text-emerald-700">{t("publicCatalog.eyebrow")}</p><h2 className="mt-2 text-3xl font-bold">{t("publicCatalog.heading")}</h2><p className="mt-3 text-slate-600">{t("publicCatalog.description")}</p></div><div className="orbita-adaptive-grid mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{catalog.items.map((id) => { const item = catalogItems[id]; if (!item) return null; const Icon = item[2]; return <article key={id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><div className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><Icon size={22}/></div><h3 className="mt-4 font-semibold">{t(item[0])}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{t(item[1])}</p></article>; })}</div></section>
    <footer className="border-t border-slate-200 bg-white px-5 py-8 text-center text-sm text-slate-500">{t("publicCatalog.footer")}</footer>
  </main>;
}
