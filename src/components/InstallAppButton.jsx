import { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";

/**
 * Instalação PWA progressiva:
 * - Android/desktop Chromium: usa beforeinstallprompt quando disponível.
 * - iOS/iPadOS: explica a instalação manual pelo menu Compartilhar.
 * - Outros navegadores: orienta a procurar a opção de instalação do navegador.
 */
export function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    setInstalled(standalone);

    const userAgent = window.navigator.userAgent || "";
    const isAppleMobile = /iPad|iPhone|iPod/.test(userAgent) ||
      (userAgent.includes("Macintosh") && window.navigator.maxTouchPoints > 1);
    const isSafari = /Safari/.test(userAgent) &&
      !/CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent);
    setIos(isAppleMobile && isSafari);

    const onPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setShowHelp(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!installPrompt) {
      setShowHelp((value) => !value);
      return;
    }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === "accepted") setInstalled(true);
    setInstallPrompt(null);
  }

  if (installed) return null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={install}
        aria-expanded={showHelp}
        aria-controls="orbita-install-help"
        className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-200/30 bg-white/5 px-5 py-3.5 font-semibold text-cyan-100 transition hover:bg-white/10"
      >
        {installPrompt ? <Download size={18} /> : <Smartphone size={18} />}
        {installPrompt ? "Instalar Órbita" : "Como instalar"}
      </button>
      {showHelp && (
        <div
          id="orbita-install-help"
          className="absolute left-0 top-full z-40 mt-3 w-[min( min( calc(100vw - 2.5rem), 22rem), 22rem)] rounded-2xl border border-white/15 bg-[#102033] p-4 text-left text-sm text-slate-200 shadow-2xl"
        >
          <p className="font-semibold text-white">Instale a Órbita no seu dispositivo</p>
          {ios ? (
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-slate-300">
              <li>Abra esta página no Safari.</li>
              <li>Toque em Compartilhar.</li>
              <li>Escolha “Adicionar à Tela de Início” e confirme.</li>
            </ol>
          ) : (
            <p className="mt-3 leading-relaxed text-slate-300">
              Abra o menu do navegador e procure “Instalar Órbita”, “Instalar aplicativo”
              ou “Adicionar à tela inicial”. A opção aparece em navegadores compatíveis
              quando os requisitos de instalação são atendidos.
            </p>
          )}
          <button
            type="button"
            onClick={() => setShowHelp(false)}
            className="mt-4 font-semibold text-cyan-200 underline"
          >
            Entendi
          </button>
        </div>
      )}
    </div>
  );
}
