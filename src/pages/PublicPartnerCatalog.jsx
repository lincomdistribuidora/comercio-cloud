import { useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { Card } from "../components/ui";
import { ArrowUpRight, LayoutDashboard, Users, Package, Wallet, Globe, Home, LifeBuoy } from "lucide-react";

const catalogItems = {
  overview: ["Visão geral", "Indicadores para acompanhar a operação.", LayoutDashboard],
  sales: ["Vendas e atendimento", "Organização de vendas, pedidos e atendimento.", Package],
  inventory: ["Estoque e produtos", "Cadastro de produtos, movimentações e reposição.", Package],
  finance: ["Gestão financeira", "Contas, despesas e visão financeira.", Wallet],
  customers: ["Clientes e equipe", "Relacionamento, cadastros e gestão de equipe.", Users],
  website: ["Site e presença digital", "Site próprio, conteúdo e divulgação.", Globe],
  "real-estate": ["Gestão imobiliária", "Imóveis, captação e relacionamento com interessados.", Home],
  support: ["Acompanhamento Órbita", "Implantação e suporte para a jornada.", LifeBuoy],
  products: ["Produtos e catálogo", "Cadastro, organização e apresentação de produtos.", Package],
  stock: ["Estoque e compras", "Saldos, movimentações, compras e reposição.", Package],
  suppliers: ["Fornecedores", "Cadastro e consulta de fornecedores.", Users],
  team: ["Equipe e funcionários", "Convites, equipe e perfis de acesso.", Users],
  reports: ["Relatórios", "Indicadores e exportação de consultas.", LayoutDashboard],
  menus: ["Cardápios e vitrines", "Cardápios, vitrines e itens publicados.", Package],
  employee_vouchers: ["Vales de funcionários", "Cadastro e acompanhamento de vales.", Wallet],
  property_management: ["Gestão imobiliária", "Captação, carteira, venda e locação de imóveis.", Home],
  quality: ["Qualidade e processos", "Gestão da qualidade e processos ISO 9001:2015.", LayoutDashboard],
};

export function PublicPartnerCatalog() {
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
        if (active) setRemoteState({ code, catalog: localData.published ? localData : null, error: localData.published ? "" : "Este parceiro ainda não publicou seu catálogo." });
      }, 0);
      return () => { active = false; window.clearTimeout(timer); };
    }
    httpsCallable(firebase.functions, "partnerPublicCatalog")({ code })
      .then(({ data }) => { if (active) setRemoteState({ code, catalog: data, error: "" }); })
      .catch((reason) => { if (active) setRemoteState({ code, catalog: null, error: reason.message || "Não foi possível abrir este catálogo." }); });
    return () => { active = false; };
  }, [code]);
  if (error) return <main className="grid min-h-screen place-items-center bg-slate-50 p-6"><Card><h1 className="text-xl font-semibold">Catálogo indisponível</h1><p className="mt-2 text-sm text-slate-600">{error}</p><a className="mt-4 inline-flex text-emerald-700 underline" href="/#/parceiros">Conhecer o programa de parceiros</a></Card></main>;
  if (!catalog) return <main className="grid min-h-screen place-items-center bg-slate-50 p-6"><p role="status">Carregando catálogo…</p></main>;
  const whatsapp = catalog.phone ? "https://wa.me/" + catalog.phone.replace(/\D/g, "") + "?text=" + encodeURIComponent("Olá! Vi seu catálogo da Órbita e gostaria de conhecer uma solução para minha empresa.") : "";
  return <main className="min-h-screen bg-slate-50 text-slate-900">
    <header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5"><a href="/#/" className="text-xl font-bold tracking-tight text-emerald-800">◉ Órbita</a><span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">Parceiro autorizado</span></div></header>
    <section className="bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-white"><div className="mx-auto max-w-6xl px-5 py-16 sm:py-24"><p className="text-sm font-semibold uppercase tracking-[.2em] text-emerald-300">{catalog.name} · parceiro Órbita</p><h1 className="mt-5 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">{catalog.headline}</h1><p className="mt-5 max-w-2xl text-base leading-7 text-slate-300">{catalog.description}</p>{whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 font-semibold text-slate-950 hover:bg-emerald-300">Falar com {catalog.name} <ArrowUpRight size={18}/></a>}</div></section>
    <section className="mx-auto max-w-6xl px-5 py-14"><div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Soluções Órbita</p><h2 className="mt-2 text-3xl font-bold">Uma plataforma que acompanha o negócio</h2><p className="mt-3 text-slate-600">Conheça algumas das possibilidades que podem ser organizadas em um pacote de acordo com a realidade de cada empresa.</p></div><div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{catalog.items.map((id) => { const item = catalogItems[id]; if (!item) return null; const Icon = item[2]; return <article key={id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><div className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><Icon size={22}/></div><h3 className="mt-4 font-semibold">{item[0]}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{item[1]}</p></article>; })}</div></section>
    <footer className="border-t border-slate-200 bg-white px-5 py-8 text-center text-sm text-slate-500">Apresentação independente de parceiro Órbita. Planos e recursos são definidos conforme a necessidade de cada empresa.</footer>
  </main>;
}
