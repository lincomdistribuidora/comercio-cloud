import { useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { onAuthStateChanged } from "firebase/auth";
import { firebase } from "../infrastructure/firebase";
import { QuoteSimulator } from "../components/QuoteSimulator";
import { createQuoteSelection, DEFAULT_QUOTE_PRICING } from "../domain/quoteCatalog";

export function CommercialPlans() {
  const [message, setMessage] = useState("");
  const [pricing, setPricing] = useState(DEFAULT_QUOTE_PRICING);
  const [selectedIndustry, setSelectedIndustry] = useState("distributor");
  const [selection, setSelection] = useState(() => createQuoteSelection("distributor"));
  const [sellers, setSellers] = useState([]);
  const [selectedSeller, setSelectedSeller] = useState("");
  const [inquiry, setInquiry] = useState(null);
  const [customer, setCustomer] = useState({ name:"", email:"", phone:"", message:"" });
  const [inquiryBusy, setInquiryBusy] = useState(false);
  const [signedUser, setSignedUser] = useState(null);
  const [customerConversations, setCustomerConversations] = useState([]);
  const [customerMessages, setCustomerMessages] = useState({});
  const [customerReply, setCustomerReply] = useState({});

  useEffect(() => {
    let alive = true;
    httpsCallable(firebase.functions, "commercialPlans")({ action: "quote-pricing" })
      .then(result => { if (alive) setPricing({ ...DEFAULT_QUOTE_PRICING, ...result.data }); })
      .catch(error => { if (alive) setMessage(error.message || "Não foi possível carregar os valores do orçamento."); });
    httpsCallable(firebase.functions, "partnerMarketplace")({ action:"directory" })
      .then(result => { if (alive) { setSellers(result.data.sellers || []); setSelectedSeller(result.data.sellers?.[0]?.uid || ""); } })
      .catch(error => { if (alive) setMessage(error.message || "Não foi possível carregar os representantes disponíveis."); });
    return () => { alive = false; };
  }, []);

  useEffect(() => onAuthStateChanged(firebase.auth, user => {
    setSignedUser(user || null);
    if (!user) { setCustomerConversations([]); return; }
    httpsCallable(firebase.functions,"partnerMarketplace")({action:"my-conversations"})
      .then(result=>setCustomerConversations(result.data.conversations||[]))
      .catch(error=>setMessage(error.message||"Não foi possível carregar suas consultas comerciais."));
  }),[]);
  async function openCustomerConversation(conversationId) {
    try {
      const {data}=await httpsCallable(firebase.functions,"partnerMarketplace")({action:"messages",conversationId});
      setCustomerMessages(current=>({...current,[conversationId]:data.messages||[]}));
      await httpsCallable(firebase.functions,"partnerMarketplace")({action:"mark-read",conversationId});
      setCustomerConversations(current=>current.map(item=>item.id===conversationId?{...item,unreadByCustomer:false}:item));
    } catch(error) { setMessage(error.message||"Não foi possível abrir a conversa."); }
  }
  async function replyCustomer(conversationId) {
    const message=customerReply[conversationId]||"";
    if(!message.trim()) return;
    try {
      await httpsCallable(firebase.functions,"partnerMarketplace")({action:"reply",conversationId,message});
      setCustomerReply(current=>({...current,[conversationId]:""}));
      await openCustomerConversation(conversationId);
    } catch(error) { setMessage(error.message||"Não foi possível enviar a resposta."); }
  }
  async function sendInquiry(event) {
    event.preventDefault();
    const signedInUser = firebase.auth.currentUser;
    if (!signedInUser) {
      setMessage("Entre na sua conta Órbita para enviar uma consulta pelo sistema. Você ainda pode falar com um representante pelo WhatsApp.");
      return;
    }
    if (!selectedSeller || !inquiry) return;
    setInquiryBusy(true); setMessage("");
    try {
      const {data:sent} = await httpsCallable(firebase.functions, "partnerMarketplace")({
        action:"contact",
        sellerUid:selectedSeller,
        name:customer.name,
        email:customer.email,
        phone:customer.phone,
        message:customer.message,
        quote:inquiry,
      });
      setMessage("Consulta enviada ao representante. Acompanhe a resposta nesta página ou pelo contato informado.");
      const {data:updated}=await httpsCallable(firebase.functions,"partnerMarketplace")({action:"my-conversations"});
      setCustomerConversations(updated.conversations||[]);
      if(sent.conversationId) await openCustomerConversation(sent.conversationId);
      setInquiry(null);
      setCustomer({name:"",email:"",phone:"",message:""});
    } catch(error) {
      setMessage(error.message || "Não foi possível enviar a consulta.");
    } finally { setInquiryBusy(false); }
  }
  const chosenSeller = sellers.find(seller => seller.uid === selectedSeller);
  const whatsappUrl = chosenSeller?.whatsappEnabled && chosenSeller?.phone
    ? "https://wa.me/" + chosenSeller.phone.replace(/[^0-9]/g, "") + "?text=" + encodeURIComponent("Olá! Gostaria de conversar sobre os planos Órbita. " + (inquiry ? "Minha estimativa atual é " + (inquiry.monthlyCents / 100).toLocaleString("pt-BR", {style:"currency",currency:"BRL"}) + "/mês para " + inquiry.industry + ". " : ""))
    : "";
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
        <QuoteSimulator selectedIndustry={selectedIndustry} setSelectedIndustry={setSelectedIndustry} selection={selection} setSelection={setSelection} pricing={pricing} onCopied={()=>setMessage("Orçamento copiado para a área de transferência.")} onInquiry={value=>{setInquiry(value);setCustomer(current=>({...current,message:"Olá! Gostaria de consultar o valor para a composição que simulei. " + value.industry + " · estimativa de " + (value.monthlyCents / 100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}) + "/mês."}));}}/>
      </section>

      {inquiry && <section id="consultar-valor" className="rounded-3xl border border-emerald-300/30 bg-[#0d2630] p-5 shadow-xl sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-300">Atendimento comercial</p><h2 className="mt-2 text-2xl font-semibold">Consulte o valor com um representante</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">A estimativa atual continua disponível acima. Um sócio habilitado como vendedor pode ajustar a proposta ao seu negócio e orientar a implantação.</p></div><button type="button" className="rounded-lg border border-white/20 px-3 py-2 text-sm" onClick={()=>setInquiry(null)}>Fechar</button></div>
        {!sellers.length ? <div className="mt-5 rounded-xl border border-dashed border-white/20 p-4 text-sm text-slate-300"><p>Ainda não há representantes com atendimento comercial publicado. Tente novamente mais tarde ou continue com a estimativa do simulador.</p><div className="mt-4 flex flex-wrap gap-3"><a href="/#/parceiros/cadastro?perfil=comercial" className="rounded-xl bg-emerald-400 px-4 py-3 font-bold text-slate-950 hover:bg-emerald-300">Seja um Representante comercial Órbita</a><a href="/#/parceiros/cadastro?perfil=desenvolvedor" className="rounded-xl border border-emerald-300/40 px-4 py-3 font-semibold text-emerald-100 hover:bg-emerald-300/10">Quero contribuir como desenvolvedor</a></div></div> : <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div className="space-y-3"><label className="block text-sm font-semibold">Representante<select className="mt-1 block w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2.5" value={selectedSeller} onChange={event=>setSelectedSeller(event.target.value)}>{sellers.map(seller=><option key={seller.uid} value={seller.uid}>{seller.name}</option>)}</select></label>{chosenSeller?.bio && <p className="rounded-xl bg-slate-900/60 p-3 text-sm text-slate-300">{chosenSeller.bio}</p>}<p className="text-xs text-slate-400">Estimativa simulada: {inquiry.industry} · {(inquiry.monthlyCents/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}/mês. A proposta final depende da conversa comercial.</p>
            {whatsappUrl && <a href={whatsappUrl} target="_blank" rel="noreferrer" className="inline-flex rounded-xl bg-emerald-400 px-4 py-3 font-bold text-slate-950 hover:bg-emerald-300">Conversar pelo WhatsApp</a>}
          </div>
          {chosenSeller?.inAppEnabled && <form className="space-y-3" onSubmit={sendInquiry}>
            {!firebase.auth.currentUser && <p className="rounded-xl border border-cyan-400/30 bg-cyan-950/50 p-3 text-sm text-cyan-100">Para enviar uma mensagem pelo Órbita, <a href="/#/login" className="font-bold underline">entre ou crie sua conta</a>. O contato pelo WhatsApp pode ser feito sem entrar.</p>}
            <label className="block text-sm">Seu nome<input className="mt-1 block w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2.5" name="inquiryName" autoComplete="name" required maxLength={80} value={customer.name} onChange={e=>setCustomer({...customer,name:e.target.value})}/></label>
            <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">E-mail<input className="mt-1 block w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2.5" type="email" name="inquiryEmail" autoComplete="email" required maxLength={254} value={customer.email} onChange={e=>setCustomer({...customer,email:e.target.value})}/></label><label className="text-sm">WhatsApp (opcional)<input className="mt-1 block w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2.5" type="tel" name="inquiryPhone" autoComplete="tel" maxLength={20} value={customer.phone} onChange={e=>setCustomer({...customer,phone:e.target.value})}/></label></div>
            <label className="block text-sm">Mensagem<textarea className="mt-1 block w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2.5" name="inquiryMessage" autoComplete="off" required maxLength={2000} rows={3} value={customer.message} onChange={e=>setCustomer({...customer,message:e.target.value})}/></label>
            <button disabled={inquiryBusy} className="rounded-xl bg-cyan-300 px-4 py-3 font-bold text-slate-950 disabled:opacity-50">{inquiryBusy ? "Enviando…" : "Enviar mensagem pelo Órbita"}</button>
          </form>}
        </div>}
      </section>}

      {signedUser && customerConversations.length>0 && <section className="rounded-3xl border border-white/10 bg-[#101f30] p-5 shadow-xl sm:p-7"><h2 className="text-xl font-semibold">Minhas consultas comerciais</h2><p className="mt-1 text-sm text-slate-300">Converse com os representantes e acompanhe valores propostos para os seus planos.</p><div className="mt-4 space-y-3">{customerConversations.map(item=><article key={item.id} className="rounded-xl border border-white/10 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{item.subject||"Consulta de planos"} {item.unreadByCustomer&&<span className="ml-2 rounded-full bg-cyan-300 px-2 py-1 text-xs text-slate-950">Nova resposta</span>}</h3><button type="button" className="rounded-lg border border-white/20 px-3 py-2 text-sm" onClick={()=>openCustomerConversation(item.id)}>Ver conversa</button></div><p className="mt-2 text-sm text-slate-300">{item.industry||"Plano personalizado"} · Simulação {(Number(item.estimatedMonthlyCents||0)/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}/mês{item.offeredMonthlyCents!=null?" · Proposta: "+(item.offeredMonthlyCents/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})+"/mês":""}</p><p className="mt-2 text-sm">{item.lastMessage}</p>{customerMessages[item.id]&&<div className="mt-3 space-y-2 border-t border-white/10 pt-3">{customerMessages[item.id].map(msg=><p key={msg.id} className="rounded-lg bg-slate-900/70 p-2 text-sm"><b>{msg.senderName}: </b>{msg.body}</p>)}</div>}<div className="mt-3 flex gap-2"><input className="min-w-0 flex-1 rounded-xl border border-slate-600 bg-slate-900 px-3 py-2" aria-label="Responder ao representante" name={"customerReply_"+item.id} autoComplete="off" value={customerReply[item.id]||""} onChange={e=>setCustomerReply({...customerReply,[item.id]:e.target.value})} placeholder="Escreva sua resposta"/><button type="button" disabled={!customerReply[item.id]?.trim()} className="rounded-xl bg-cyan-300 px-3 py-2 font-bold text-slate-950 disabled:opacity-50" onClick={()=>replyCustomer(item.id)}>Enviar</button></div></article>)}</div></section>}
      <div className="flex flex-wrap gap-4 border-t border-white/10 pt-5 text-sm"><a className="text-cyan-200 underline" href="/#/home">Voltar à página inicial</a><a className="text-cyan-200 underline" href="/#/login">Entrar como cliente</a><a className="text-emerald-200 underline" href="/#/parceiros">Conhecer benefícios para sócios</a></div>
    </main>
  </div>;
}
