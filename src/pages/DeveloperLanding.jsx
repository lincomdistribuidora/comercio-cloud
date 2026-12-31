import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { LanguageSelector } from "../components/LanguageSelector";
import { ArrowRight, Code2, GitPullRequest, Building2, SlidersHorizontal } from "lucide-react";

export function DeveloperLanding() {
  const {t,i18n}=useTranslation();
  const [projects,setProjects]=useState(null),[error,setError]=useState(false);
  useEffect(()=>{
    let active=true;
    httpsCallable(firebase.functions,"developerProjects")({action:"directory"}).then(({data})=>{if(active)setProjects(data.projects||[]);}).catch(()=>{if(active)setError(true);});
    return ()=>{active=false;};
  },[]);
  return <div className="min-h-screen bg-[#081321] text-slate-100">
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#081321]/95 backdrop-blur"><nav className="mx-auto orbita-fluid flex flex-wrap items-center justify-between gap-4 px-5 py-4"><a href="/#/home" className="text-2xl font-bold text-cyan-300">◉ Órbita</a><div className="flex flex-wrap items-center gap-4 text-sm"><LanguageSelector compact/><a href="/#/home">{t("authPage.nav.home")}</a><a href="/#/parceiros">{t("access.partner.title")}</a><a href="/#/login">{t("authPage.nav.login")}</a></div></nav></header>
    <main className="mx-auto max-w-6xl px-5 pb-16">
      <section className="py-16 sm:py-24"><p className="text-sm font-semibold text-violet-300">{t("developerWorkspace.title")}</p><h1 className="mt-3 max-w-4xl text-4xl font-bold leading-tight sm:text-6xl">{t("developerPublic.headline")}</h1><p className="mt-5 max-w-3xl text-lg leading-relaxed text-slate-300">{t("developerPublic.intro")}</p><a href="/#/desenvolvedores/portal" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-violet-300 px-5 py-3.5 font-bold text-slate-950">{t("developerPublic.enter")}<ArrowRight size={18}/></a></section>
      <section className="grid gap-4 sm:grid-cols-2">{[[Code2,"templates"],[GitPullRequest,"contribute"],[SlidersHorizontal,"participation"],[Building2,"companies"]].map(([Icon,id])=><article key={id} className="rounded-2xl border border-white/10 bg-[#102137] p-6"><Icon className="text-violet-300"/><h2 className="mt-4 text-xl font-semibold">{t("developerPublic."+id+"Title")}</h2><p className="mt-2 leading-relaxed text-slate-300">{t("developerPublic."+id+"Text")}</p></article>)}</section>
      <section className="mt-12 rounded-2xl border border-violet-300/20 bg-violet-300/[.06] p-6"><h2 className="text-2xl font-bold">{t("developerWorkspace.journey")}</h2><ol className="mt-4 list-decimal space-y-3 pl-5 text-slate-300">{["step1","step2","step3","step4","step5"].map(key=><li key={key}>{t(`developerWorkspace.${key}`)}</li>)}</ol><p className="mt-5 text-sm text-violet-200">{t("developerPublic.permission")}</p></section>
      <section className="mt-12"><h2 className="text-2xl font-bold">{t("developerPublic.catalog")}</h2><p className="mt-2 text-sm text-slate-400">{t("developerProjects.disclaimer")}</p>{error?<p role="alert" className="mt-5 text-amber-200">{t("developerPublic.catalogError")}</p>:projects===null?<p role="status" className="mt-5">{t("loading")}</p>:projects.length===0?<p className="mt-5 text-slate-400">{t("developerPublic.catalogEmpty")}</p>:<div className="mt-5 grid gap-4 sm:grid-cols-2">{projects.map(project=><article key={project.id} className="rounded-2xl border border-white/15 p-5"><p className="text-xs text-violet-300">{project.segment}</p><h3 className="mt-1 text-lg font-semibold">{project.title}</h3><p className="mt-2 whitespace-pre-wrap text-sm text-slate-300">{project.description}</p><p className="mt-3 font-semibold">{project.priceCents==null?t("developerProjects.estimate"):new Intl.NumberFormat(i18n.language,{style:"currency",currency:"BRL"}).format(project.priceCents/100)+" · "+t("developerProjects."+project.pricing)}</p><a href={project.contactUrl} rel="noopener noreferrer" target="_blank" className="mt-4 inline-block text-violet-300 underline">{t("developerPublic.contact")}</a></article>)}</div>}</section>
    </main>
  </div>;
}
