import { useEffect, useState } from "react";
import { Download, Share, Smartphone } from "lucide-react";

/** Instalação nativa quando disponível e instruções manuais nos demais navegadores. */
export function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform] = useState("other");
  const [browser, setBrowser] = useState("other");
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    setInstalled(standalone);

    const userAgent = window.navigator.userAgent || "";
    const isAppleMobile =
      /iPad|iPhone|iPod/.test(userAgent) ||
      (userAgent.includes("Macintosh") && window.navigator.maxTouchPoints > 1);

    if (isAppleMobile) setPlatform("ios");
    else if (/Android/i.test(userAgent)) setPlatform("android");
    else if (/Windows/i.test(userAgent)) setPlatform("windows");
    else if (/Macintosh|Mac OS X/i.test(userAgent)) setPlatform("mac");
    else if (/Linux/i.test(userAgent)) setPlatform("linux");

    if (/Edg\//i.test(userAgent) || /EdgiOS/i.test(userAgent)) setBrowser("edge");
    else if (/CriOS|Chrome/i.test(userAgent) && !/Edg/i.test(userAgent)) setBrowser("chrome");
    else if (/Safari/i.test(userAgent) && !/Chrome|CriOS/i.test(userAgent)) setBrowser("safari");
    else if (/Firefox|FxiOS/i.test(userAgent)) setBrowser("firefox");

    const onPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setShowGuide(false);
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
      setShowGuide((visible) => !visible);
      return;
    }

    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === "accepted") setInstalled(true);
    setInstallPrompt(null);
  }

  if (installed) return null;

  const guide = (() => {
    if (platform === "ios") {
      return {
        title: "Adicionar Órbita à tela inicial do iPhone ou iPad",
        steps: [
          "Toque no botão Compartilhar do navegador (ícone de quadrado com uma seta para cima).",
          "Role as opções e escolha “Adicionar à Tela de Início”. Se não aparecer, toque em “Mais” para localizar a opção.",
          "Confirme em “Adicionar”. O ícone da Órbita ficará disponível na tela inicial.",
        ],
        note: browser === "safari"
          ? "No Safari, use o botão Compartilhar na barra do navegador."
          : "No Chrome ou em outro navegador do iPhone, abra o menu Compartilhar e procure “Adicionar à Tela de Início”. O iOS não oferece o aviso automático usado pelo Chrome no computador.",
      };
    }
    if (platform === "android") {
      return {
        title: "Instalar Órbita no Android",
        steps: [
          "Abra o menu do navegador (⋮), no canto superior.",
          "Escolha “Instalar aplicativo” ou “Adicionar à tela inicial”.",
          "Confirme a instalação para criar o ícone da Órbita.",
        ],
        note: "No Chrome, a opção pode aparecer como “Instalar app”. Se não aparecer, atualize a página e confira se está usando HTTPS.",
      };
    }
    if (platform === "windows" || platform === "linux") {
      return {
        title: "Instalar Órbita neste computador",
        steps: browser === "edge"
          ? ["Abra o menu do Edge (⋯).", "Entre em “Aplicativos” e escolha “Instalar este site como um aplicativo”.", "Confirme em “Instalar”."]
          : ["No Chrome, abra o menu (⋮).", "Procure “Transmitir, salvar e compartilhar” e escolha “Instalar página como app” (ou o ícone de instalação na barra de endereço).", "Confirme em “Instalar”."],
        note: "Se a opção não estiver disponível, verifique se o site está aberto em HTTPS e se o navegador está atualizado.",
      };
    }
    if (platform === "mac") {
      return {
        title: "Instalar Órbita no Mac",
        steps: browser === "safari"
          ? ["No Safari, abra o menu “Arquivo”.", "Escolha “Adicionar ao Dock…”.", "Confirme para adicionar a Órbita ao Dock."]
          : ["No Chrome, use o menu (⋮) e procure a opção “Instalar página como app”.", "No Safari do macOS Sonoma ou posterior, use “Arquivo” → “Adicionar ao Dock…”.", "Confirme a adição."],
        note: "A disponibilidade depende da versão do macOS e do navegador.",
      };
    }
    return {
      title: "Adicionar Órbita ao seu dispositivo",
      steps: ["Abra o menu do navegador.", "Procure “Instalar aplicativo” ou “Adicionar à tela inicial”.", "Se a opção não existir, tente abrir o site no Chrome, Edge ou Safari."],
      note: "A instalação manual depende dos recursos oferecidos pelo navegador.",
    };
  })();

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={install}
        aria-expanded={showGuide}
        aria-controls="orbita-install-guide"
        className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-200/30 bg-white/5 px-5 py-3.5 font-semibold text-cyan-100 transition hover:bg-white/10"
      >
        {installPrompt ? <Download size={18} /> : platform === "ios" ? <Share size={18} /> : <Smartphone size={18} />}
        {installPrompt ? "Instalar aplicativo" : platform === "ios" ? "Como adicionar ao iPhone" : "Como instalar o aplicativo"}
      </button>

      {showGuide && !installPrompt && (
        <section
          id="orbita-install-guide"
          aria-live="polite"
          className="w-full max-w-md rounded-xl border border-cyan-200/20 bg-[#101f31] p-4 text-sm text-slate-200 shadow-xl"
        >
          <h3 className="font-semibold text-cyan-100">{guide.title}</h3>
          <ol className="mt-3 list-decimal space-y-2 pl-5">
            {guide.steps.map((step) => <li key={step}>{step}</li>)}
          </ol>
          <p className="mt-3 text-xs leading-relaxed text-slate-400">{guide.note}</p>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="mt-3 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/5"
          >
            Fechar instruções
          </button>
        </section>
      )}
    </div>
  );
}
