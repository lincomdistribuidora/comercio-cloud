import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { LanguageSelector } from "../components/LanguageSelector";
import { httpsCallable } from "firebase/functions";
import { onAuthStateChanged } from "firebase/auth";
import { firebase } from "../infrastructure/firebase";
import { QuoteSimulator } from "../components/QuoteSimulator";
import { createQuoteSelection, DEFAULT_QUOTE_PRICING } from "../domain/quoteCatalog";

export function CommercialPlans() {
  const { t } = useTranslation();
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
    ? "https://wa.me/" + chosenSeller.phone.replace(/[^0-9]/g, "") + "?text=" + encodeURIComponent(t("commercialPlans.whatsappMessage", { estimate: inquiry ? t("commercialPlans.estimateWhatsApp", { industry: inquiry.industry, amount: (inquiry.monthlyCents / 100).toLocaleString("pt-BR", {style:"currency",currency:"BRL"}) }) : "" }))
    : "";
  return <div className="min-h-screen bg-[#081321] text-slate-100">
    <header className="orbita-workspace-header sticky top-0 z-50 border-b border-white/10 bg-[#081321]/95 shadow-lg shadow-black/10 backdrop-blur-xl">
      <nav className="mx-auto flex orbita-fluid flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-10">
        <a href="/#/home" className="flex items-center gap-3 text-xl font-bold tracking-tight"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-cyan-300 to-blue-600 text-[#071321]">◉</span><span>Órbita <span className="font-medium text-cyan-300">Comércio Cloud</span></span></a>
        <div className="flex flex-wrap items-center justify-end gap-2 text-sm font-semibold">
          <LanguageSelector compact />
          <a href="/#/home" className="rounded-xl border border-white/15 px-3 py-2 text-slate-100 hover:bg-white/5">{t("commercialPlans.navHome")}</a>
          <a href="/#/planos" aria-current="page" className="rounded-xl border border-cyan-300/40 bg-cyan-300/10 px-3 py-2 text-cyan-100">{t("commercialPlans.navPlans")}</a>
          <a href="/#/parceiros" className="rounded-xl border border-emerald-300/25 px-3 py-2 text-emerald-200 hover:bg-emerald-300/10">{t("commercialPlans.navPartners")}</a>
          <a href="/#/login" className="rounded-xl bg-cyan-300 px-4 py-2.5 text-center font-bold text-slate-950 hover:bg-cyan-200">{t("commercialPlans.navLogin")}</a>
          <a href="/#/parceiros/cadastro?perfil=desenvolvedor" className="rounded-lg px-2 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-300/10 hover:text-emerald-100">{t("commercialPlans.navJoin")}</a>
        </div>
      </nav>
    </header>
    <main className="mx-auto w-full orbita-fluid space-y-8 px-4 py-7 sm:px-6 lg:px-10 lg:py-10">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-300/20 bg-emerald-300/[.05] p-5"><div><p className="text-sm font-semibold text-emerald-200">{t("commercialPlans.communityTitle")}</p><p className="mt-1 max-w-3xl text-sm text-slate-300">{t("commercialPlans.communityDescription")}</p></div><div className="flex flex-wrap gap-2"><a href="/#/parceiros" className="rounded-xl border border-emerald-200/30 px-4 py-2.5 text-sm font-semibold text-emerald-100 hover:bg-emerald-200/10">{t("commercialPlans.communityLearn")}</a><a href="/#/parceiros/cadastro?perfil=desenvolvedor" className="rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-300">{t("commercialPlans.communityDeveloper")}</a></div></section>
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">{t("commercialPlans.eyebrow")}</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{t("commercialPlans.title")}</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-slate-300">{t("commercialPlans.description")}</p></div>
        <p role="status" className="text-sm text-cyan-100">{message}</p>
      </section>
      <section className="rounded-3xl border border-white/10 bg-[#101f30] p-4 shadow-xl shadow-black/10 sm:p-6 lg:p-8">
        <QuoteSimulator selectedIndustry={selectedIndustry} setSelectedIndustry={setSelectedIndustry} selection={selection} setSelection={setSelection} pricing={pricing} onCopied={()=>setMessage(t("commercialPlans.quoteCopied"))} onInquiry={value=>{setInquiry(value);setCustomer(current=>({...current,message:t("commercialPlans.defaultInquiry", { industry: value.industry, amount: (value.monthlyCents / 100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}) })}));}}/>
      </section>

      {inquiry && <section id="consultar-valor" className="rounded-3xl border border-emerald-300/30 bg-[#0d2630] p-5 shadow-xl sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-300">{t("commercialPlans.commercialSupport")}</p><h2 className="mt-2 text-2xl font-semibold">{t("commercialPlans.askRepresentative")}</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">{t("commercialPlans.representativeDescription")}</p></div><button type="button" className="rounded-lg border border-white/20 px-3 py-2 text-sm" onClick={()=>setInquiry(null)}>{t("commercialPlans.close")}</button></div>
        {!sellers.length ? <div className="mt-5 rounded-xl border border-dashed border-white/20 p-4 text-sm text-slate-300"><p>{t("commercialPlans.noSellers")}</p><div className="mt-4 flex flex-wrap gap-3"><a href="/#/parceiros/cadastro?perfil=comercial" className="rounded-xl bg-emerald-400 px-4 py-3 font-bold text-slate-950 hover:bg-emerald-300">{t("commercialPlans.becomeRepresentative")}</a><a href="/#/parceiros/cadastro?perfil=desenvolvedor" className="rounded-xl border border-emerald-300/40 px-4 py-3 font-semibold text-emerald-100 hover:bg-emerald-300/10">{t("commercialPlans.developerContribution")}</a></div></div> : <div className="orbita-adaptive-grid mt-5 grid gap-5 lg:grid-cols-2">
          <div className="space-y-3"><label className="block text-sm font-semibold">{t("commercialPlans.representative")}<select className="mt-1 block w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2.5" value={selectedSeller} onChange={event=>setSelectedSeller(event.target.value)}>{sellers.map(seller=><option key={seller.uid} value={seller.uid}>{seller.name}</option>)}</select></label>{chosenSeller?.bio && <p className="rounded-xl bg-slate-900/60 p-3 text-sm text-slate-300">{chosenSeller.bio}</p>}<p className="text-xs text-slate-400">{t("commercialPlans.estimateDetails", { industry: inquiry.industry, amount: (inquiry.monthlyCents/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}) })}</p>
            {whatsappUrl && <a href={whatsappUrl} target="_blank" rel="noreferrer" className="inline-flex rounded-xl bg-emerald-400 px-4 py-3 font-bold text-slate-950 hover:bg-emerald-300">{t("commercialPlans.whatsapp")}</a>}
          </div>
          {chosenSeller?.inAppEnabled && <form className="space-y-3" onSubmit={sendInquiry}>
            {!firebase.auth.currentUser && <p className="rounded-xl border border-cyan-400/30 bg-cyan-950/50 p-3 text-sm text-cyan-100">{t("commercialPlans.signInToContact")} <a href="/#/login" className="font-bold underline">{t("commercialPlans.signInCreate")}</a>. {t("commercialPlans.whatsappWithoutSignIn")}</p>}
            <label className="block text-sm">{t("commercialPlans.name")}<input className="mt-1 block w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2.5" name="inquiryName" autoComplete="name" required maxLength={80} value={customer.name} onChange={e=>setCustomer({...customer,name:e.target.value})}/></label>
            <div className="orbita-adaptive-grid grid gap-3 sm:grid-cols-2"><label className="text-sm">{t("commercialPlans.email")}<input className="mt-1 block w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2.5" type="email" name="inquiryEmail" autoComplete="email" required maxLength={254} value={customer.email} onChange={e=>setCustomer({...customer,email:e.target.value})}/></label><label className="text-sm">{t("commercialPlans.whatsappOptional")}<input className="mt-1 block w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2.5" type="tel" name="inquiryPhone" autoComplete="tel" maxLength={20} value={customer.phone} onChange={e=>setCustomer({...customer,phone:e.target.value})}/></label></div>
            <label className="block text-sm">{t("commercialPlans.message")}<textarea className="mt-1 block w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2.5" name="inquiryMessage" autoComplete="off" required maxLength={2000} rows={3} value={customer.message} onChange={e=>setCustomer({...customer,message:e.target.value})}/></label>
            <button disabled={inquiryBusy} className="rounded-xl bg-cyan-300 px-4 py-3 font-bold text-slate-950 disabled:opacity-50">{inquiryBusy ? t("commercialPlans.sending") : t("commercialPlans.sendOrbitaMessage")}</button>
          </form>}
        </div>}
      </section>}

      {signedUser && customerConversations.length>0 && <section className="rounded-3xl border border-white/10 bg-[#101f30] p-5 shadow-xl sm:p-7"><h2 className="text-xl font-semibold">{t("commercialPlans.myConversations")}</h2><p className="mt-1 text-sm text-slate-300">{t("commercialPlans.conversationsDescription")}</p><div className="mt-4 space-y-3">{customerConversations.map(item=><article key={item.id} className="rounded-xl border border-white/10 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{item.subject||t("commercialPlans.planInquiry")} {item.unreadByCustomer&&<span className="ml-2 rounded-full bg-cyan-300 px-2 py-1 text-xs text-slate-950">{t("commercialPlans.newReply")}</span>}</h3><button type="button" className="rounded-lg border border-white/20 px-3 py-2 text-sm" onClick={()=>openCustomerConversation(item.id)}>{t("commercialPlans.viewConversation")}</button></div><p className="mt-2 text-sm text-slate-300">{item.industry||"Plano personalizado"} · Simulação {(Number(item.estimatedMonthlyCents||0)/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}/mês{item.offeredMonthlyCents!=null?" · Proposta: "+(item.offeredMonthlyCents/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})+"/mês":""}</p><p className="mt-2 text-sm">{item.lastMessage}</p>{customerMessages[item.id]&&<div className="mt-3 space-y-2 border-t border-white/10 pt-3">{customerMessages[item.id].map(msg=><p key={msg.id} className="rounded-lg bg-slate-900/70 p-2 text-sm"><b>{msg.senderName}: </b>{msg.body}</p>)}</div>}<div className="mt-3 flex gap-2"><input className="min-w-0 flex-1 rounded-xl border border-slate-600 bg-slate-900 px-3 py-2" aria-label="Responder ao representante" name={"customerReply_"+item.id} autoComplete="off" value={customerReply[item.id]||""} onChange={e=>setCustomerReply({...customerReply,[item.id]:e.target.value})} placeholder={t("commercialPlans.writeReply")}/><button type="button" disabled={!customerReply[item.id]?.trim()} className="rounded-xl bg-cyan-300 px-3 py-2 font-bold text-slate-950 disabled:opacity-50" onClick={()=>replyCustomer(item.id)}>{t("commercialPlans.send")}</button></div></article>)}</div></section>}
      <div className="flex flex-wrap gap-4 border-t border-white/10 pt-5 text-sm"><a className="text-cyan-200 underline" href="/#/home">{t("commercialPlans.backHome")}</a><a className="text-cyan-200 underline" href="/#/login">{t("commercialPlans.enterAsCustomer")}</a><a className="text-emerald-200 underline" href="/#/parceiros">{t("commercialPlans.partnerBenefits")}</a></div>
    </main>
  </div>;
}
