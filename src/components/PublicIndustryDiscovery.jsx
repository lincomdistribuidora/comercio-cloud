import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { httpsCallable } from "firebase/functions";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Package, Users } from "lucide-react";
import { INDUSTRIES } from "../domain/industryCatalog";
import { firebase, isFirebase } from "../infrastructure/firebase";

const segments = [
  ["human_resources","RH e recrutamento"],
  ["distributor","Distribuidora"],["restaurant","Restaurante"],["snackBar","Lanchonete"],["market","Mercado"],["bakery","Padaria"],["butcher","Açougue"],["clothing","Loja de roupas"],["barbershop","Barbearia"],["beautySalon","Salão de beleza"],["clinic","Clínica"],["realEstate","Imobiliária"],["agent","Corretor(a)"],["construction","Construção civil"],["transit","Transporte coletivo público"],["sanitation","Saneamento básico"],["maintenance","Manutenção e assistência técnica"],
];

export function PublicIndustryDiscovery() {
  const { t } = useTranslation();
  const [form, setForm] = useState({ category:"services", segment:"", otherSegment:"", businessName:"", contactName:"", email:"", city:"", desiredFeatures:"", consent:false, website:"" });
  const [state, setState] = useState({ busy:false, message:"", error:false });
  const availableRef = useRef(null);
  const previewRef = useRef(null);
  const segmentKeys = { snack_bar:"snackBar", tobacco_shop:"tobaccoShop", independent_seller:"independentSeller", real_estate:"realEstate", real_estate_agent:"agent", construction_company:"construction", public_transport:"transit", beauty_salon:"beautySalon" };
  const segmentLabel = id => t("publicSite.industry.segments." + (segmentKeys[id] || id));
  const scrollSegments = (ref, direction) => ref.current?.scrollBy({ left: direction * Math.max(260, ref.current.clientWidth * .8), behavior:"smooth" });
  useEffect(() => {
    const timer = window.setInterval(() => {
      for (const rail of [availableRef.current, previewRef.current]) {
        if (!rail || rail.matches(":hover") || rail.contains(document.activeElement)) continue;
        const max = rail.scrollWidth - rail.clientWidth;
        if (max < 4) continue;
        const next = rail.scrollLeft + Math.max(260, rail.clientWidth * .8);
        rail.scrollTo({ left: next >= max - 16 ? 0 : next, behavior:"smooth" });
      }
    }, 6000);
    return () => window.clearInterval(timer);
  }, []);
  const change = (key, value) => setForm(current => ({...current,[key]:value}));
  async function submit(event) {
    event.preventDefault();
    if (!isFirebase) return setState({busy:false,message:t("publicSite.industry.unavailable"),error:true});
    setState({busy:true,message:"",error:false});
    try {
      await httpsCallable(firebase.functions,"industrySuggestions")({action:"submit",payload:form});
      setForm({category:"services",segment:"",otherSegment:"",businessName:"",contactName:"",email:"",city:"",desiredFeatures:"",consent:false,website:""});
      setState({busy:false,message:t("publicSite.industry.thanks"),error:false});
    } catch(error) {
      setState({busy:false,message:error.message || t("publicSite.industry.sendError"),error:true});
    }
  }
  const input = "mt-2 w-full rounded-xl border border-white/15 bg-[#0b1928] px-3 py-3 text-white placeholder:text-slate-500";
  return <section id="segmentos" className="scroll-mt-24 border-y border-white/10 bg-[#0b1928]">
    <div className="mx-auto orbita-fluid px-5 py-20 sm:px-8">
      <div className="max-w-3xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">{t("publicSite.industry.eyebrow")}</p><h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{t("publicSite.industry.title")}</h2><p className="mt-5 leading-relaxed text-slate-400">{t("publicSite.industry.description")}</p></div>
      <section aria-labelledby="available-segments-title" className="mt-9">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><h3 id="available-segments-title" className="text-2xl font-bold">{t("publicSite.industry.carousel.carouselTitle")}</h3><p className="mt-2 text-sm text-slate-400">{t("publicSite.industry.carousel.carouselDescription")}</p></div><div className="flex gap-2"><button type="button" aria-label={t("publicSite.industry.carousel.previous")} onClick={() => scrollSegments(availableRef,-1)} className="rounded-full border border-white/15 p-2 hover:bg-white/5"><ChevronLeft size={18}/></button><button type="button" aria-label={t("publicSite.industry.carousel.next")} onClick={() => scrollSegments(availableRef,1)} className="rounded-full border border-white/15 p-2 hover:bg-white/5"><ChevronRight size={18}/></button></div></div>
        <div ref={availableRef} className="mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3">{INDUSTRIES.filter(item=>item.active).map(item=><article key={item.id} className="w-64 shrink-0 snap-start rounded-2xl border border-cyan-300/25 bg-[#10263a] p-5"><span className="text-xs font-bold uppercase tracking-wider text-cyan-300">{t("publicSite.industry.carousel.active")}</span><h4 className="mt-3 text-lg font-semibold">{segmentLabel(item.id)}</h4><p className="mt-2 min-h-10 text-sm text-slate-400">{t("publicSite.industry.carousel.cardDescription")}</p><a href="/#/planos" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-cyan-200 hover:text-white">{t("publicSite.industry.carousel.segmentAction")} <ArrowRight size={15}/></a></article>)}</div>
      </section>
      <section aria-labelledby="preview-segments-title" className="mt-8 rounded-3xl border border-amber-300/20 bg-amber-300/[.035] p-6 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><h3 id="preview-segments-title" className="text-2xl font-bold">{t("publicSite.industry.carousel.previewTitle")}</h3><p className="mt-2 text-sm text-slate-400">{t("publicSite.industry.carousel.previewDescription")}</p></div><div className="flex gap-2"><button type="button" aria-label={t("publicSite.industry.carousel.previous")} onClick={() => scrollSegments(previewRef,-1)} className="rounded-full border border-white/15 p-2 hover:bg-white/5"><ChevronLeft size={18}/></button><button type="button" aria-label={t("publicSite.industry.carousel.next")} onClick={() => scrollSegments(previewRef,1)} className="rounded-full border border-white/15 p-2 hover:bg-white/5"><ChevronRight size={18}/></button></div></div>
        <div ref={previewRef} className="mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3">{INDUSTRIES.filter(item=>!item.active).map(item=><article key={item.id} className="w-64 shrink-0 snap-start rounded-2xl border border-amber-300/20 bg-[#121e2b] p-5"><span className="text-xs font-bold uppercase tracking-wider text-amber-200">{t("publicSite.industry.carousel.preview")}</span><h4 className="mt-3 text-lg font-semibold">{segmentLabel(item.id)}</h4><p className="mt-2 min-h-10 text-sm text-slate-400">{t("publicSite.industry.carousel.previewCardDescription")}</p><button type="button" onClick={() => document.getElementById("sugestoes")?.scrollIntoView({behavior:"smooth"})} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-amber-100 hover:text-white">{t("publicSite.industry.carousel.suggestAction")} <ArrowRight size={15}/></button></article>)}</div>
      </section>
      <div className="orbita-adaptive-grid mt-10 grid gap-5 lg:grid-cols-2">
        <article className="rounded-3xl border border-cyan-300/20 bg-[#10263a] p-7">
          <div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-cyan-300/10 text-cyan-200"><Users size={24}/></span><div><p className="text-xs font-bold uppercase tracking-wider text-cyan-300">{t("publicSite.industry.exampleOne")}</p><h3 className="text-xl font-bold">{t("publicSite.industry.services")}</h3></div></div>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">{t("publicSite.industry.servicesIntro")}</p>
          <ul className="mt-5 space-y-3 text-sm text-slate-200">{["serviceBarber","serviceClinics","serviceMaintenance","serviceTransit","serviceWater"].map(key=><li key={key} className="flex gap-2"><Check size={17} className="mt-0.5 shrink-0 text-cyan-300"/><span>{t("publicSite.industry."+key)}</span></li>)}</ul>
        </article>
        <article className="rounded-3xl border border-blue-300/20 bg-[#122238] p-7">
          <div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-300/10 text-blue-200"><Package size={24}/></span><div><p className="text-xs font-bold uppercase tracking-wider text-blue-300">{t("publicSite.industry.exampleTwo")}</p><h3 className="text-xl font-bold">{t("publicSite.industry.productSales")}</h3></div></div>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">{t("publicSite.industry.productIntro")}</p>
          <ul className="mt-5 space-y-3 text-sm text-slate-200">{["distributor","market","retail","independent"].map(key=><li key={key} className="flex gap-2"><Check size={17} className="mt-0.5 shrink-0 text-blue-300"/><span>{t("publicSite.industry."+key)}</span></li>)}</ul>
        </article>
      </div>
      <div id="sugestoes" className="mt-8 scroll-mt-28 rounded-3xl border border-white/10 bg-white/[.035] p-7 sm:p-9">
        <div className="max-w-3xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">{t("publicSite.industry.suggestionsTitle")}</p><h3 className="mt-3 text-2xl font-bold">{t("publicSite.industry.suggestionsHeading")}</h3><p className="mt-3 text-sm leading-relaxed text-slate-400">{t("publicSite.industry.suggestionsDescription")}</p></div>
        <form onSubmit={submit} className="orbita-adaptive-grid mt-7 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-200">{t("publicSite.industry.operationType")}<select name="category" autoComplete="off" required value={form.category} onChange={e=>change("category",e.target.value)} className={input}><option value="services">{t("publicSite.industry.serviceType")}</option><option value="products">{t("publicSite.industry.productType")}</option><option value="both">{t("publicSite.industry.bothType")}</option><option value="other">{t("publicSite.industry.other")}</option></select></label>
          <label className="text-sm font-medium text-slate-200">{t("publicSite.industry.yourIndustry")}<select name="segment" autoComplete="off" required value={form.segment} onChange={e=>change("segment",e.target.value)} className={input}><option value="">{t("publicSite.industry.select")}</option>{segments.map(([key,value])=><option key={key} value={value}>{t("publicSite.industry.segments."+key)}</option>)}<option value="other">{t("publicSite.industry.other")}</option></select></label>
          {form.segment==="other" && <label className="text-sm font-medium text-slate-200 sm:col-span-2">{t("publicSite.industry.otherSegment")}<input name="otherSegment" autoComplete="off" required maxLength={100} value={form.otherSegment} onChange={e=>change("otherSegment",e.target.value)} className={input}/></label>}
          <label className="text-sm font-medium text-slate-200">{t("publicSite.industry.businessName")}<input name="businessName" autoComplete="organization" maxLength={120} value={form.businessName} onChange={e=>change("businessName",e.target.value)} className={input}/></label>
          <label className="text-sm font-medium text-slate-200">{t("publicSite.industry.city")}<input name="city" autoComplete="address-level2" maxLength={100} placeholder={t("publicSite.industry.exampleCity")} value={form.city} onChange={e=>change("city",e.target.value)} className={input}/></label>
          <label className="text-sm font-medium text-slate-200">{t("publicSite.industry.contactName")}<input name="contactName" autoComplete="name" maxLength={120} value={form.contactName} onChange={e=>change("contactName",e.target.value)} className={input}/></label>
          <label className="text-sm font-medium text-slate-200">{t("publicSite.industry.email")}<input name="email" autoComplete="email" type="email" maxLength={254} value={form.email} onChange={e=>change("email",e.target.value)} className={input}/></label>
          <label className="text-sm font-medium text-slate-200 sm:col-span-2">{t("publicSite.industry.desiredFeatures")}<textarea name="desiredFeatures" autoComplete="off" required minLength={10} maxLength={3000} rows={5} value={form.desiredFeatures} onChange={e=>change("desiredFeatures",e.target.value)} placeholder={t("publicSite.industry.featurePlaceholder")} className={input}/></label>
          <label aria-hidden="true" className="hidden">Website<input name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={e=>change("website",e.target.value)}/></label>
          <label className="flex items-start gap-3 text-sm text-slate-300 sm:col-span-2"><input name="consent" required type="checkbox" checked={form.consent} onChange={e=>change("consent",e.target.checked)} className="mt-1 accent-cyan-300"/><span>{t("publicSite.industry.consent")}</span></label>
          <div className="sm:col-span-2"><button disabled={state.busy} className="inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-6 py-3 font-bold text-slate-950 transition hover:bg-cyan-200 disabled:opacity-60">{state.busy?t("publicSite.industry.sending"):t("publicSite.industry.submit")} <ArrowRight size={17}/></button>{state.message&&<p role={state.error?"alert":"status"} className={`mt-3 text-sm ${state.error?"text-rose-300":"text-emerald-300"}`}>{state.message}</p>}</div>
        </form>
      </div>
    </div>
  </section>;
}
