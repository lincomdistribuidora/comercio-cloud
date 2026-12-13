import { useRef, useState } from "react";
import { Camera, Trash2, UserRound } from "lucide-react";
import { deleteObject, getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { updateProfile } from "firebase/auth";
import { firebase, isFirebase } from "../infrastructure/firebase";
import { Button } from "./ui";

export function UserProfilePhoto({ user }) {
  const userKey = `${user?.uid || ""}:${user?.photoURL || ""}`;
  const [photoState, setPhotoState] = useState({ key: "", url: "" });
  const photoURL = photoState.key === userKey ? photoState.url : user?.photoURL || "";
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const inputRef = useRef(null);

  async function savePhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!isFirebase || !firebase.auth?.currentUser || !user?.uid) {
      setMessage("Entre novamente para alterar sua foto de perfil.");
      return;
    }
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 3 * 1024 * 1024) {
      setMessage("Escolha PNG, JPEG ou WebP de até 3 MB.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const destination = ref(firebase.storage, `profiles/${user.uid}/avatar`);
      await uploadBytes(destination, file, { contentType: file.type });
      const url = await getDownloadURL(destination);
      await updateProfile(firebase.auth.currentUser, { photoURL: url });
      setPhotoState({ key: userKey, url });
      setMessage("Foto de perfil atualizada.");
    } catch (error) {
      setMessage(error.message || "Não foi possível salvar a foto.");
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto() {
    if (!isFirebase || !firebase.auth?.currentUser || !user?.uid) return;
    setBusy(true);
    setMessage("");
    try {
      await deleteObject(ref(firebase.storage, `profiles/${user.uid}/avatar`));
      await updateProfile(firebase.auth.currentUser, { photoURL: null });
      setPhotoState({ key: userKey, url: "" });
      setMessage("Foto de perfil removida.");
    } catch (error) {
      if (error.code === "storage/object-not-found") {
        await updateProfile(firebase.auth.currentUser, { photoURL: null });
        setPhotoState({ key: userKey, url: "" });
        setMessage("Foto de perfil removida.");
      } else setMessage(error.message || "Não foi possível remover a foto.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
        {photoURL ? <img src={photoURL} alt="" className="h-full w-full object-cover" /> : <UserRound size={23} aria-hidden="true" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{user?.displayName || user?.name || "Meu perfil"}</p>
        <div className="mt-1 flex flex-wrap gap-2">
          <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={savePhoto} aria-label="Escolher foto de perfil" />
          <Button type="button" secondary className="px-2 py-1 text-xs" disabled={busy || !isFirebase} onClick={() => inputRef.current?.click()}>
            <Camera size={14} /> {busy ? "Salvando…" : photoURL ? "Trocar foto" : "Adicionar foto"}
          </Button>
          {photoURL && <Button type="button" secondary className="px-2 py-1 text-xs" disabled={busy} onClick={removePhoto} aria-label="Remover foto de perfil"><Trash2 size={14} /> Remover</Button>}
        </div>
        {message && <p role="status" className="mt-1 text-xs text-slate-500 dark:text-slate-400">{message}</p>}
      </div>
    </div>
  );
}
