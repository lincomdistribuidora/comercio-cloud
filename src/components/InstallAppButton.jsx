import { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";

/**
 * Usa o diálogo nativo quando o navegador oferece suporte.
 * No Windows, mantém uma alternativa visível com instruções do Chrome
 * quando o evento beforeinstallprompt não é disponibilizado.
 */
export function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform] = useState("dispositivo");
  const [showInstallHelp, setShowInstallHelp] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    setInstalled(standalone);

    const userAgent = window.navigator.userAgent || "";
    const isAppleMobile =
      /iPad|iPhone|iPod/.test(userAgent) ||
      (userAgent.includes("Macintosh") && window.navigator.maxTouchPoints > 1);
    const isIOSBrowser = isAppleMobile &&
      /Safari/.test(userAgent) &&
      !/CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent);

    if (isIOSBrowser) {
      setPlatform("iPhone ou iPad");
    } else if (/Android/i.test(userAgent)) {
      setPlatform("Android");
    } else if (/Windows/i.test(userAgent)) {
      setPlatform("Windows");
    } else if (/Macintosh|Mac OS X/i.test(userAgent)) {
      setPlatform("macOS");
    } else if (/Linux/i.test(userAgent)) {
      setPlatform("Linux");
    }

    const onPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
      setShowInstallHelp(false);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setShowInstallHelp(false);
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
      if (platform === "Windows") {
        setShowInstallHelp((visible) => !visible);
      }
      return;
    }

    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === "accepted") setInstalled(true);
    setInstallPrompt(null);
  }

  if (installed) return null;

  if (!installPrompt) {
    if (platform === "iPhone ou iPad") {
      return (
        <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3.5 text-sm text-slate-300">
          <Smartphone size={17} />
          No Safari: Compartilhar → Adicionar à Tela de Início
        </span>
      );
    }

    if (platform === "Windows") {
      return (
        <div className="flex flex-col items-start gap-3">
          <button
            type="button"
            onClick={install}
            aria-expanded={showInstallHelp}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-200/30 bg-white/5 px-5 py-3.5 font-semibold text-cyan-100 transition hover:bg-white/10"
          >
            <Download size={18} />
            Instalar no Windows
          </button>
          {showInstallHelp && (
            <div className="max-w-md rounded-xl border border-white/10 bg-slate-900/80 p-4 text-sm leading-relaxed text-slate-300">
              <p className="font-semibold text-white">Instalar pelo Google Chrome</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                <li>Abra o menu do Chrome (⋮), no canto superior direito.</li>
                <li>Procure <strong className="text-white">Transmitir, salvar e compartilhar</strong>.</li>
                <li>Selecione <strong className="text-white">Instalar página como app</strong> ou a opção de instalação da Órbita, se aparecer.</li>
                <li>Confirme em <strong className="text-white">Instalar</strong>.</li>
              </ol>
              <p className="mt-2 text-xs text-slate-400">
                Se a opção não aparecer, atualize a página e confira se o Chrome está atualizado. A instalação também pode aparecer como um ícone na barra de endereço.
              </p>
            </div>
          )}
        </div>
      );
    }

    return null;
  }

  return (
    <button
      type="button"
      onClick={install}
      className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-200/30 bg-white/5 px-5 py-3.5 font-semibold text-cyan-100 transition hover:bg-white/10"
    >
      <Download size={18} />
      Instalar no {platform}
    </button>
  );
}
