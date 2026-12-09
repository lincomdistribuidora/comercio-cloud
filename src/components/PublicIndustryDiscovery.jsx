import { useState } from "react";
import { httpsCallable } from "firebase/functions";
import { ArrowRight, Check, Package, Users } from "lucide-react";
import { firebase, isFirebase } from "../infrastructure/firebase";

const segments = ["Distribuidora","Restaurante","Lanchonete","Mercado","Padaria","Açougue","Loja de roupas","Barbearia","Salão de beleza","Clínica","Imobiliária","Corretor(a)","Construção civil","Transporte coletivo público","Saneamento básico","Manutenção e assistência técnica"];

export function PublicIndustryDiscovery() {
  const [form, setForm] = useState({ category:"services", segment:"", otherSegment:"", businessName:"", contactName:"", email:"", city:"", desiredFeatures:"", consent:false, website:"" });
  const [state, setState] = useState({ busy:false, message:"", error:false });
  const change = (key, value) => setForm(current => ({...current,[key]:value}));
  async function submit(event) {
    event.preventDefault();
    if (!isFirebase) return setState({busy:false,message:"O envio estará disponível quando o site estiver conectado ao Firebase.",error:true});
    setState({busy:true,message:"",error:false});
    try {
      await httpsCallable(firebase.functions,"industrySuggestions")({action:"submit",payload:form});
      setForm({category:"services",segment:"",otherSegment:"",businessName:"",contactName:"",email:"",city:"",desiredFeatures:"",consent:false,website:""});
      setState({busy:false,message:"Sugestão recebida! Obrigado por ajudar a construir a Órbita.",error:false});
    } catch(error) {
      setState({busy:false,message:error.message || "Não foi possível enviar agora. Tente novamente mais tarde.",error:true});
    }
  }
  const input = "mt-2 w-full rounded-xl border border-white/15 bg-[#0b1928] px-3 py-3 text-white placeholder:text-slate-500";
  return <section id="segmentos" className="scroll-mt-24 border-y border-white/10 bg-[#0b1928]">
    <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
      <div className="max-w-3xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Feita para diferentes operações</p><h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Seu segmento é único. Sua gestão também pode ser.</h2><p className="mt-5 leading-relaxed text-slate-400">Cada negócio tem uma rotina própria. Veja dois exemplos e conte o que está faltando para a realidade da sua empresa.</p></div>
      <div className="mt-10 grid gap-5 lg:grid-cols-2">
        <article className="rounded-3xl border border-cyan-300/20 bg-[#10263a] p-7">
          <div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-cyan-300/10 text-cyan-200"><Users size={24}/></span><div><p className="text-xs font-bold uppercase tracking-wider text-cyan-300">Exemplo 01</p><h3 className="text-xl font-bold">Serviços</h3></div></div>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">Para empresas que vendem atendimento, mão de obra ou serviços recorrentes.</p>
          <ul className="mt-5 space-y-3 text-sm text-slate-200">{["Barbearias e salões: agenda, clientes, equipe e recebimentos","Clínicas: atendimentos, cadastro de clientes e financeiro","Manutenção: ordens de serviço, técnicos, materiais e acompanhamento","Transporte coletivo público (ex.: Transcol): linhas, frota, escalas, manutenção e ocorrências (necessidades para avaliação)","Saneamento Básico: equipes de campo, ordens de serviço e manutenção de redes (necessidades para avaliação)"].map(item=><li key={item} className="flex gap-2"><Check size={17} className="mt-0.5 shrink-0 text-cyan-300"/><span>{item}</span></li>)}</ul>
        </article>
        <article className="rounded-3xl border border-blue-300/20 bg-[#122238] p-7">
          <div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-300/10 text-blue-200"><Package size={24}/></span><div><p className="text-xs font-bold uppercase tracking-wider text-blue-300">Exemplo 02</p><h3 className="text-xl font-bold">Vendas de produtos</h3></div></div>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">Para quem compra, armazena, distribui ou vende produtos a consumidores e empresas.</p>
          <ul className="mt-5 space-y-3 text-sm text-slate-200">{["Distribuidoras: catálogo, estoque, vendas, clientes, fornecedores e financeiro","Mercados, padarias e açougues: produtos, movimentações e vendas","Lojas: cadastro de produtos, equipe, recebimentos e despesas","Vendedores independentes: catálogo, pedidos e controle financeiro"].map(item=><li key={item} className="flex gap-2"><Check size={17} className="mt-0.5 shrink-0 text-blue-300"/><span>{item}</span></li>)}</ul>
        </article>
      </div>
      <div id="sugestoes" className="mt-8 scroll-mt-28 rounded-3xl border border-white/10 bg-white/[.035] p-7 sm:p-9">
        <div className="max-w-3xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Ajude a construir os próximos módulos</p><h3 className="mt-3 text-2xl font-bold">O que a Órbita deveria fazer pelo seu negócio?</h3><p className="mt-3 text-sm leading-relaxed text-slate-400">Conte seu segmento e os recursos que gostaria de encontrar. As sugestões serão analisadas para orientar a evolução da plataforma; o envio não significa que o recurso já esteja disponível ou tenha prazo de desenvolvimento.</p></div>
        <form onSubmit={submit} className="mt-7 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-200">Tipo de operação<select name="category" autoComplete="off" required value={form.category} onChange={e=>change("category",e.target.value)} className={input}><option value="services">Prestação de serviços</option><option value="products">Venda de produtos</option><option value="both">Serviços e produtos</option><option value="other">Outro</option></select></label>
          <label className="text-sm font-medium text-slate-200">Seu segmento<select name="segment" autoComplete="off" required value={form.segment} onChange={e=>change("segment",e.target.value)} className={input}><option value="">Selecione</option>{segments.map(s=><option key={s} value={s}>{s}</option>)}<option value="other">Outro segmento</option></select></label>
          {form.segment==="other" && <label className="text-sm font-medium text-slate-200 sm:col-span-2">Qual é o segmento?<input name="otherSegment" autoComplete="off" required maxLength={100} value={form.otherSegment} onChange={e=>change("otherSegment",e.target.value)} className={input}/></label>}
          <label className="text-sm font-medium text-slate-200">Nome da empresa (opcional)<input name="businessName" autoComplete="organization" maxLength={120} value={form.businessName} onChange={e=>change("businessName",e.target.value)} className={input}/></label>
          <label className="text-sm font-medium text-slate-200">Cidade / Estado (opcional)<input name="city" autoComplete="address-level2" maxLength={100} placeholder="Ex.: Vila Velha - ES" value={form.city} onChange={e=>change("city",e.target.value)} className={input}/></label>
          <label className="text-sm font-medium text-slate-200">Seu nome (opcional)<input name="contactName" autoComplete="name" maxLength={120} value={form.contactName} onChange={e=>change("contactName",e.target.value)} className={input}/></label>
          <label className="text-sm font-medium text-slate-200">E-mail para contato (opcional)<input name="email" autoComplete="email" type="email" maxLength={254} value={form.email} onChange={e=>change("email",e.target.value)} className={input}/></label>
          <label className="text-sm font-medium text-slate-200 sm:col-span-2">O que você gostaria que a Órbita fizesse?<textarea name="desiredFeatures" autoComplete="off" required minLength={10} maxLength={3000} rows={5} value={form.desiredFeatures} onChange={e=>change("desiredFeatures",e.target.value)} placeholder="Conte como funciona sua operação e quais controles, telas ou recursos fariam diferença." className={input}/></label>
          <label aria-hidden="true" className="hidden">Website<input name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={e=>change("website",e.target.value)}/></label>
          <label className="flex items-start gap-3 text-sm text-slate-300 sm:col-span-2"><input name="consent" required type="checkbox" checked={form.consent} onChange={e=>change("consent",e.target.checked)} className="mt-1 accent-cyan-300"/><span>Autorizo o uso dessas informações pela equipe da Órbita para analisar a sugestão e, se eu informar meu e-mail, entrar em contato sobre ela.</span></label>
          <div className="sm:col-span-2"><button disabled={state.busy} className="inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-6 py-3 font-bold text-slate-950 transition hover:bg-cyan-200 disabled:opacity-60">{state.busy?"Enviando...":"Enviar sugestão"} <ArrowRight size={17}/></button>{state.message&&<p role={state.error?"alert":"status"} className={`mt-3 text-sm ${state.error?"text-rose-300":"text-emerald-300"}`}>{state.message}</p>}</div>
        </form>
      </div>
    </div>
  </section>;
}
