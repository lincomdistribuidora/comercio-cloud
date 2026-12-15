import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { updateProfile } from "firebase/auth";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { Camera, LoaderCircle } from "lucide-react";
import { firebase } from "../infrastructure/firebase";
import { greetingPeriod, sessionDisplayName } from "../domain/greeting";
import { publishProfilePhoto, readProfilePhoto, subscribeProfilePhoto } from "../domain/profilePhotoSync";
/** Mantém identidade visível e atualiza a saudação quando muda o horário ou a aba volta ao foco. */
export function SessionGreeting({ user, member, showPhoto = true }) {
  const { t } = useTranslation(),
    [hour, setHour] = useState(() => new Date().getHours());
  const [photoOverride, setPhotoOverride] = useState(null);
  const currentUid = user?.uid || firebase.auth.currentUser?.uid;
  const photoURL = photoOverride?.uid === currentUid ? photoOverride.url : readProfilePhoto(currentUid, user?.photoURL || "");
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileInput = useRef(null);
  useEffect(() => subscribeProfilePhoto(({ uid, url }) => {
    if (uid === currentUid) setPhotoOverride({ uid, url });
  }), [currentUid]);
  useEffect(() => {
    const update = () => setHour(new Date().getHours()),
      timer = setInterval(update, 60000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  const name = sessionDisplayName(user, member) || t("header.user");
  async function changePhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/png","image/jpeg","image/webp"].includes(file.type) || file.size > 3 * 1024 * 1024) {
      window.alert(t("header.profilePhotoError"));
      return;
    }
    const uid = user?.uid || firebase.auth.currentUser?.uid;
    if (!uid) return;
    setPhotoBusy(true);
    try {
      const target = ref(firebase.storage, "profiles/" + uid + "/avatar");
      await uploadBytes(target, file, { contentType:file.type });
      const url = await getDownloadURL(target);
      const authUser = firebase.auth.currentUser;
      if (authUser) await updateProfile(authUser, { photoURL:url });
      setPhotoOverride({ uid, url });
      publishProfilePhoto(uid, url);
    } catch {
      window.alert(t("header.profilePhotoFailed"));
    } finally { setPhotoBusy(false); }
  }
  return (
    <div className="flex min-w-0 items-center gap-2 text-right">
      {showPhoto && <>
        <button type="button" disabled={photoBusy} onClick={() => fileInput.current?.click()} aria-label={t("header.changeProfilePhoto")} title={t("header.changeProfilePhoto")} className="relative grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full border border-cyan-300/30 bg-slate-100 text-slate-700 hover:ring-2 hover:ring-cyan-300/50 disabled:opacity-60">
          {photoURL ? <img src={photoURL} alt="" className="h-full w-full object-cover"/> : photoBusy ? <LoaderCircle size={17} className="animate-spin"/> : <Camera size={17}/>}
        </button>
        <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={changePhoto}/>
      </>}
      <div className="min-w-0">
        <p className="break-words text-sm font-semibold">{t("header." + greetingPeriod(hour), { name })}</p>
        <p className="break-all text-xs text-slate-500 dark:text-slate-300">{user?.email || user?.username || member?.email || t("header.signedIn")}</p>
      </div>
    </div>
  );
}
