import { isMirror } from "../infrastructure/mirrorSession.js";
import { httpsCallable } from "../infrastructure/mirrorCallable.js";
import { firebase, isFirebase } from "../infrastructure/firebase";
import { MAX_RESUME_BYTES } from "../domain/recruitment.js";

// Informações pessoais de candidatos nunca passam pelo cache geral do workspace.
export async function recruitmentCall(action, params) {
  if (!isMirror && (!isFirebase || !firebase?.functions)) throw Error("O recrutamento requer conexão com o servidor.");
  const timeout = ["hrReport","hrAgenda","hrOrganizationSave","hrAgendaReindex"].includes(action) ? 125000 : 30000;
  const { data } = await httpsCallable(firebase.functions, "recruitment", { timeout })({ ...params, action });
  return data;
}
export function encodeResume(file) {
  if (!file) return Promise.resolve("");
  if (file.size > MAX_RESUME_BYTES || !/\.pdf$/i.test(file.name)) return Promise.reject(Error("Selecione um PDF de até 2 MB."));
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(Error("Não foi possível ler o currículo."));
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.readAsDataURL(file);
  });
}
export function downloadResume(pdf) {
  const binary = atob(pdf);
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes],{type:"application/pdf"}));
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = "curriculo.pdf";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
