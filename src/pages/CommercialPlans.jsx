import { useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { QuoteSimulator } from "../components/QuoteSimulator";
import { createQuoteSelection, DEFAULT_QUOTE_PRICING } from "../domain/quoteCatalog";

export function CommercialPlans() {
  const [message, setMessage] = useState("");
  const [pricing, setPricing] = useState(DEFAULT_QUOTE_PRICING);
  const [selectedIndustry, setSelectedIndustry] = useState("distributor");
  const [selection, setSelection] = useState(() => createQuoteSelection("distributor"));

  useEffect(() => {
    let alive = true;
    httpsCallable(firebase.functions, "commercialPlans")({ action: "quote-pricing" })
      .then(result => { if (alive) setPricing({ ...DEFAULT_QUOTE_PRICING, ...result.data }); })
      .catch(error => { if (alive) setMessage(error.message || "Não foi possível carregar os valores do orçamento."); });
    return () => { alive = false; };
  }, []);

  return <div className="min-h-screen bg-[#081321] text-slate-100">
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#081321]/95 shadow-lg shadow-black/10 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-10">
        <a href="/#/home" className="flex items-center gap-3 text-xl font-bold tracking-tight"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-cyan-300 to-blue-600 text-[#071321]">◉</span><span>Órbita <span className="font-medium text-cyan-300">Comércio Cloud</span></span></a>
        <div className="flex flex-wrap items-center justify-end gap-2 text-sm font-semibold">
          <a href="/#/home" className="rounded-xl border border-white/15 px-3 py-2 text-slate-100 hover:bg-white/5">Página inicial</a>
          <a href="/#/planos" aria-current="page" className="rounded-xl border border-cyan-300/40 bg-cyan-300/10 px-3 py-2 text-cyan-100">Planos e orçamento</a>
          <a href="/#/parceiros" className="rounded-xl border border-emerald-300/25 px-3 py-2 text-emerald-200 hover:bg-emerald-300/10">Benefícios para sócios</a>
          <a href="/#/login" className="rounded-xl bg-cyan-300 px-4 py-2.5 text-center font-bold text-slate-950 hover:bg-cyan-200">Entrar como cliente Órbita</a>
          <a href="/#/parceiros/cadastro" className="rounded-lg px-2 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-300/10 hover:text-emerald-100">Seja sócio</a>
        </div>
      </nav>
    </header>
    <main className="mx-auto w-full max-w-[1600px] space-y-8 px-4 py-7 sm:px-6 lg:px-10 lg:py-10">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Órbita Comércio Cloud</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Planos e orçamento por segmento</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-slate-300">Explore uma composição inicial para o seu negócio e ajuste módulos, páginas e componentes para simular o investimento mensal.</p></div>
        <p role="status" className="text-sm text-cyan-100">{message}</p>
      </section>
      <section className="rounded-3xl border border-white/10 bg-[#101f30] p-4 shadow-xl shadow-black/10 sm:p-6 lg:p-8">
        <QuoteSimulator selectedIndustry={selectedIndustry} setSelectedIndustry={setSelectedIndustry} selection={selection} setSelection={setSelection} pricing={pricing} onCopied={()=>setMessage("Orçamento copiado para a área de transferência.")}/>
      </section>
      <div className="flex flex-wrap gap-4 border-t border-white/10 pt-5 text-sm"><a className="text-cyan-200 underline" href="/#/home">Voltar à página inicial</a><a className="text-cyan-200 underline" href="/#/login">Entrar como cliente</a><a className="text-emerald-200 underline" href="/#/parceiros">Conhecer benefícios para sócios</a></div>
    </main>
  </div>;
}
