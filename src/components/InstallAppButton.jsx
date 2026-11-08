import { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";

/**
 * Usa o diálogo nativo de instalação quando o navegador oferece suporte.
 * No iOS, a instalação continua dependendo do fluxo do Safari.
 */
export function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform] = useState("dispositivo");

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
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!installPrompt) return;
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
