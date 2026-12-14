import { useState } from "react";
import { httpsCallable } from "firebase/functions";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { updateProfile } from "firebase/auth";
import { useTranslation } from "react-i18next";
import { Camera, Save } from "lucide-react";
import { firebase } from "../infrastructure/firebase";

const initial = profile => ({ photoURL: profile?.portfolio?.photoURL || firebase.auth?.currentUser?.photoURL || "", ...(profile?.portfolio || {}), published: profile?.portfolio?.published === true });

export function DeveloperPortfolioEditor({ profile, onSaved }) {
  const { t } = useTranslation();
  const [formState, setFormState] = useState(() => ({ profile, value: initial(profile) }));
  const form = formState.profile === profile ? formState.value : initial(profile);
  const setForm = next => setFormState({ profile, value: typeof next === "function" ? next(form) : next });
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const change = (key,value) => setForm(current => ({...current,[key]:value}));
  async function save(event) {
    event.preventDefault();
    setBusy(true); setMessage("");
    try {
      let photoURL = form.photoURL || "";
      if (photo) {
        if (!["image/png","image/jpeg","image/webp"].includes(photo.type) || photo.size > 3 * 1024 * 1024) throw new Error(t("developerPortfolio.photoHint"));
        const uid = firebase.auth.currentUser?.uid;
        if (!uid) throw new Error(t("denied"));
        const target = ref(firebase.storage, "profiles/" + uid + "/avatar");
        await uploadBytes(target, photo, { contentType:photo.type });
        photoURL = await getDownloadURL(target);
        if (firebase.auth.currentUser) await updateProfile(firebase.auth.currentUser, { photoURL });
      }
      const payload = {...form, photoURL};
      const {data} = await httpsCallable(firebase.functions,"developerContributions")({action:"savePortfolio",portfolio:payload});
      setForm(data.portfolio || payload); setPhoto(null); setMessage(t("developerPortfolio.saved")); onSaved?.(data.portfolio || payload);
    } catch(error) { setMessage(error.message || t("developerPortfolio.failed")); }
    finally { setBusy(false); }
  }
  const input="mt-1 w-full rounded-xl border border-white/15 bg-[#091521] px-3 py-2.5 text-white placeholder:text-slate-500";
  return <form onSubmit={save} className="mt-5 rounded-2xl border border-cyan-300/20 bg-[#0b1928] p-5">
    <h3 className="text-lg font-semibold">{t("developerPortfolio.title")}</h3><p className="mt-1 text-sm text-slate-400">{t("developerPortfolio.description")}</p>
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      <label className="text-sm">{t("developerPortfolio.name")}<input className={input} maxLength={80} value={form.displayName||""} onChange={e=>change("displayName",e.target.value)}/></label>
      <label className="text-sm">{t("developerPortfolio.headline")}<input className={input} maxLength={120} value={form.headline||""} onChange={e=>change("headline",e.target.value)}/></label>
      <label className="text-sm sm:col-span-2">{t("developerPortfolio.bio")}<textarea className={input} rows="3" maxLength={1000} value={form.bio||""} onChange={e=>change("bio",e.target.value)}/></label>
      <label className="text-sm sm:col-span-2">{t("developerPortfolio.experience")}<textarea className={input} rows="3" maxLength={1500} value={form.experience||""} onChange={e=>change("experience",e.target.value)}/></label>
      <label className="text-sm sm:col-span-2">{t("developerPortfolio.skills")}<input className={input} maxLength={500} value={form.skills||""} onChange={e=>change("skills",e.target.value)}/></label>
      <label className="text-sm">{t("developerPortfolio.linkedin")}<input className={input} type="url" maxLength={300} value={form.linkedinUrl||""} onChange={e=>change("linkedinUrl",e.target.value)}/></label>
      <label className="text-sm">{t("developerPortfolio.website")}<input className={input} type="url" maxLength={300} value={form.websiteUrl||""} onChange={e=>change("websiteUrl",e.target.value)}/></label>
      <label className="text-sm">{t("developerPortfolio.contactEmail")}<input className={input} type="email" maxLength={160} value={form.contactEmail||""} onChange={e=>change("contactEmail",e.target.value)}/></label>
      <label className="text-sm">{t("developerPortfolio.contactPhone")}<input className={input} type="tel" maxLength={40} value={form.contactPhone||""} onChange={e=>change("contactPhone",e.target.value)}/></label>
      <label className="sm:col-span-2 text-sm"><span className="flex items-center gap-2"><Camera size={16}/>{t("developerPortfolio.photo")}</span><input className={input} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setPhoto(e.target.files?.[0]||null)}/><span className="mt-1 block text-xs text-slate-500">{t("developerPortfolio.photoHint")}</span>{form.photoURL&&<img src={form.photoURL} alt={t("developerPortfolio.photo")} className="mt-3 h-16 w-16 rounded-full object-cover"/>}</label>
    </div>
    <label className="mt-4 flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={form.published===true} onChange={e=>change("published",e.target.checked)}/><span>{t("developerPortfolio.publish")}</span></label>
    {message&&<p role="status" className="mt-3 text-sm text-cyan-200">{message}</p>}
    <p className="mt-2 text-xs text-slate-400">{t(form.published?"developerPortfolio.published":"developerPortfolio.private")}</p>
    <button type="submit" disabled={busy} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-4 py-2.5 font-semibold text-slate-950 disabled:opacity-60"><Save size={16}/>{busy?t("developerPortfolio.saving"):t("developerPortfolio.save")}</button>
  </form>;
}
