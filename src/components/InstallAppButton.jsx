import { useEffect, useState } from "react";
import { Check, Download, ExternalLink, Share, Smartphone } from "lucide-react";

export function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform] = useState("other");
  const [browser, setBrowser] = useState("other");
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
    setInstalled(window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true);
    const ua = window.navigator.userAgent || "";
    const appleMobile = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && window.navigator.maxTouchPoints > 1);
    if (appleMobile) setPlatform("ios");
    else if (/Android/i.test(ua)) setPlatform("android");
    else if (/Windows/i.test(ua)) setPlatform("windows");
    else if (/Macintosh|Mac OS X/i.test(ua)) setPlatform("mac");
    else if (/Linux/i.test(ua)) setPlatform("linux");
    if (/Edg\//i.test(ua) || /EdgiOS/i.test(ua)) setBrowser("edge");
    else if (/CriOS|Chrome/i.test(ua) && !/Edg/i.test(ua)) setBrowser("chrome");
    else if (/Safari/i.test(ua) && !/Chrome|CriOS/i.test(ua)) setBrowser("safari");
    else if (/Firefox|FxiOS/i.test(ua)) setBrowser("firefox");

    setInstallPrompt(window.__orbitaInstallPrompt || null);
    }, 0);
    const onPromptReady = () => setInstallPrompt(window.__orbitaInstallPrompt || null);
    const onInstalled = () => { setInstalled(true); setInstallPrompt(null); setShowGuide(false); };
    window.addEventListener("orbita-install-prompt-ready", onPromptReady);
    window.addEventListener("orbita-app-installed", onInstalled);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("orbita-install-prompt-ready", onPromptReady);
      window.removeEventListener("orbita-app-installed", onInstalled);
    };
  }, []);

  async function install() {
    if (installed) {
      if (window.location.hash !== "#/home") window.location.hash = "/home";
      else window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (!installPrompt) { setShowGuide((visible) => !visible); return; }
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice?.outcome === "accepted") setInstalled(true);
    } catch { setShowGuide(true); }
    finally { setInstallPrompt(null); }
  }

  const guide = (() => {
    if (platform === "ios") return {
      title: "Adicionar Órbita à tela inicial do iPhone ou iPad",
      steps: ["Toque no botão Compartilhar do Safari.", "Escolha “Adicionar à Tela de Início”. Se a opção não aparecer, abra “Mais”.", "Confirme em “Adicionar” para criar o ícone da Órbita."],
      note: "No iPhone e iPad, a instalação é feita pelo menu Compartilhar; o Safari não exibe o prompt automático.",
    };
    if (platform === "android") return {
      title: "Instalar Órbita no Android",
      steps: ["Abra o menu do navegador (⋮).", "Escolha “Instalar aplicativo” ou “Adicionar à tela inicial”.", "Confirme para criar o ícone da Órbita."],
      note: "A opção depende do navegador e pode aparecer após alguns segundos de uso do site.",
    };
    if (platform === "windows" || platform === "linux") return {
      title: "Instalar Órbita neste computador",
      steps: browser === "edge" ? ["Abra o menu do Edge (⋯).", "Entre em “Aplicativos” e escolha “Instalar este site como um aplicativo”.", "Confirme em “Instalar”."] : ["Abra o menu do Chrome (⋮) ou Edge (⋯).", "Escolha “Instalar aplicativo” ou use o ícone de instalação na barra de endereço.", "Confirme a instalação."],
      note: "Se a opção não aparecer, confira se o navegador está atualizado e se o site está em HTTPS.",
    };
    if (platform === "mac") return {
      title: "Adicionar Órbita ao Mac",
      steps: browser === "safari" ? ["No Safari, abra o menu “Arquivo”.", "Escolha “Adicionar ao Dock…”.", "Confirme para adicionar a Órbita."] : ["Abra o menu do Chrome ou Edge.", "Escolha “Instalar aplicativo”.", "Confirme a instalação."],
      note: "A disponibilidade depende da versão do sistema e do navegador.",
    };
    return {
      title: "Adicionar Órbita ao seu dispositivo",
      steps: ["Abra o menu do navegador.", "Procure “Instalar aplicativo” ou “Adicionar à tela inicial”.", "Confirme a instalação."],
      note: "A instalação depende dos recursos oferecidos pelo navegador.",
    };
  })();

  return <div className="flex flex-col items-start gap-2">
    <button type="button" onClick={install} aria-expanded={!installed && showGuide} aria-controls="orbita-install-guide"
      className={"inline-flex items-center justify-center gap-2 rounded-xl border px-5 py-3.5 font-semibold transition hover:bg-white/10 " + (installed ? "border-emerald-300/30 bg-emerald-300/10 text-emerald-100" : "border-cyan-200/30 bg-white/5 text-cyan-100")}>
      {installed ? <ExternalLink size={18} /> : installPrompt ? <Download size={18} /> : platform === "ios" ? <Share size={18} /> : <Smartphone size={18} />}
      {installed ? "Ir para o aplicativo" : installPrompt ? "Instalar Órbita" : platform === "ios" ? "Adicionar ao iPhone" : "Instalar Órbita"}
    </button>
    {installed && <p className="inline-flex items-center gap-1.5 text-xs text-emerald-200"><Check size={14} /> Aplicativo já instalado neste dispositivo.</p>}
    {showGuide && !installed && !installPrompt && <section id="orbita-install-guide" aria-live="polite" className="w-full max-w-md rounded-xl border border-cyan-200/20 bg-[#101f31] p-4 text-sm text-slate-200 shadow-xl">
      <h3 className="font-semibold text-cyan-100">{guide.title}</h3>
      <ol className="mt-3 list-decimal space-y-2 pl-5">{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol>
      <p className="mt-3 text-xs leading-relaxed text-slate-400">{guide.note}</p>
      <button type="button" onClick={() => setShowGuide(false)} className="mt-3 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/5">Fechar instruções</button>
    </section>}
  </div>;
}
