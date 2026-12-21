import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { isSellerAppPath, sellerAppUrl, sellerAppOrigin } from "../domain/sellerApp.js";

/** A instalação usa o manifesto da janela de vendas, com sessão própria. */
export function SellerInstallButton({ loginPath }) {
  const dedicated = isSellerAppPath(window.location.pathname);
  const [prompt, setPrompt] = useState(() => window.__orbitaInstallPrompt || null);
  const [guide, setGuide] = useState(false);
  const [installed, setInstalled] = useState(() =>
    dedicated && window.matchMedia?.("(display-mode: standalone)").matches);
  useEffect(() => {
    const ready = () => setPrompt(window.__orbitaInstallPrompt || null);
    const done = () => { setPrompt(null); setInstalled(true); setGuide(false); };
    window.addEventListener("orbita-install-prompt-ready", ready);
    window.addEventListener("orbita-app-installed", done);
    return () => {
      window.removeEventListener("orbita-install-prompt-ready", ready);
      window.removeEventListener("orbita-app-installed", done);
    };
  }, []);
  async function install() {
    if (!prompt) { setGuide(v => !v); return; }
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch { setGuide(true); }
    finally {
      window.__orbitaInstallPrompt = null;
      setPrompt(null);
    }
  }
  const style = "grid size-10 shrink-0 place-items-center rounded-xl border border-slate-400/40";
  if (!dedicated) return <a className={style} href={sellerAppOrigin(window.location, import.meta.env.VITE_SELLER_APP_ORIGIN) + sellerAppUrl(loginPath)} target="_blank" rel="noopener noreferrer"
    title="Abrir e instalar Órbita - Vendas" aria-label="Abrir e instalar Órbita - Vendas"><Download size={19}/></a>;
  if (installed) return null;
  return <div className="relative">
    <button type="button" className={style} onClick={install} aria-label="Instalar Órbita - Vendas"
      title="Instalar Órbita - Vendas" aria-expanded={guide}><Download size={19}/></button>
    {guide && <div role="status" className="absolute right-0 top-full z-40 mt-2 w-64 rounded-xl border border-slate-400/40 bg-surface p-4 text-sm shadow-xl">
      <div className="flex items-center justify-between gap-2"><b>Instalar Órbita - Vendas</b>
        <button type="button" aria-label="Fechar instruções" onClick={() => setGuide(false)}><X size={18}/></button></div>
      <p className="mt-2">Se o aviso não aparecer, no Chrome abra ⋮ → Transmitir, salvar e compartilhar → Instalar página como app. Confirme o nome Órbita - Vendas. O Chrome pode variar o nome do menu.</p>
    </div>}
  </div>;
}
