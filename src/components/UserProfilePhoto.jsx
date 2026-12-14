import { useEffect, useRef, useState } from "react";
import { Camera, Pencil, Trash2, UserRound } from "lucide-react";
import { deleteObject, getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { updateProfile } from "firebase/auth";
import { firebase, isFirebase } from "../infrastructure/firebase";

const MAX_AVATAR_BYTES = 3 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

export function UserProfilePhoto({ user }) {
  const uid = user?.uid || "";
  const [photoState, setPhotoState] = useState({ uid: "", url: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const inputRef = useRef(null);
  const photoURL = photoState.uid === uid ? photoState.url : user?.photoURL || "";

  useEffect(() => {
    let active = true;
    if (!uid || !isFirebase) return () => { active = false; };

    getDownloadURL(ref(firebase.storage, `profiles/${uid}/avatar`))
      .then((url) => {
        if (active) setPhotoState({ uid, url });
      })
      .catch((error) => {
        if (error.code !== "storage/object-not-found" && active) {
          setMessage("Não foi possível carregar sua foto de perfil.");
        }
      });

    return () => { active = false; };
  }, [uid]);

  async function savePhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const currentUser = firebase.auth?.currentUser;
    if (!isFirebase || !currentUser || currentUser.uid !== uid) {
      setMessage("Entre novamente para alterar sua foto de perfil.");
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.includes(file.type) || file.size > MAX_AVATAR_BYTES) {
      setMessage("Escolha PNG, JPEG ou WebP de até 3 MB.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const destination = ref(firebase.storage, `profiles/${uid}/avatar`);
      await uploadBytes(destination, file, { contentType: file.type });
      const url = await getDownloadURL(destination);
      await updateProfile(currentUser, { photoURL: url });
      setPhotoState({ uid, url });
      setMessage("Foto de perfil atualizada.");
    } catch (error) {
      setMessage(error.message || "Não foi possível salvar a foto.");
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto() {
    const currentUser = firebase.auth?.currentUser;
    if (!isFirebase || !currentUser || currentUser.uid !== uid) return;
    setBusy(true);
    setMessage("");
    try {
      await deleteObject(ref(firebase.storage, `profiles/${uid}/avatar`));
    } catch (error) {
      if (error.code !== "storage/object-not-found") {
        setMessage(error.message || "Não foi possível remover a foto.");
        setBusy(false);
        return;
      }
    }
    try {
      await updateProfile(currentUser, { photoURL: null });
      setPhotoState({ uid, url: "" });
      setMessage("Foto de perfil removida.");
    } catch (error) {
      setMessage(error.message || "Não foi possível atualizar o perfil.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-w-0 items-center gap-3 py-1">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        onChange={savePhoto}
        aria-label="Escolher foto de perfil"
      />
      <button
        type="button"
        disabled={busy || !isFirebase}
        onClick={() => inputRef.current?.click()}
        aria-label={photoURL ? "Editar foto de perfil" : "Adicionar foto de perfil"}
        title={photoURL ? "Editar foto de perfil" : "Adicionar foto de perfil"}
        className="group relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-slate-100 text-slate-500 ring-1 ring-slate-300 transition hover:ring-2 hover:ring-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600"
      >
        {photoURL
          ? <img src={photoURL} alt="" className="h-full w-full object-cover" />
          : <UserRound size={24} aria-hidden="true" />}
        <span className="absolute bottom-0 right-0 grid h-6 w-6 place-items-center rounded-full border-2 border-surface bg-brand text-white">
          {busy ? <span className="text-[10px]" aria-hidden="true">…</span> : photoURL ? <Pencil size={12} aria-hidden="true" /> : <Camera size={12} aria-hidden="true" />}
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{user?.displayName || user?.name || "Meu perfil"}</p>
        {message && <p role="status" className="mt-1 text-xs text-slate-500 dark:text-slate-400">{message}</p>}
        {photoURL && (
          <button
            type="button"
            disabled={busy}
            onClick={removePhoto}
            className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 disabled:opacity-50 dark:text-slate-400"
          >
            <Trash2 size={12} aria-hidden="true" /> Remover foto
          </button>
        )}
      </div>
    </div>
  );
}
