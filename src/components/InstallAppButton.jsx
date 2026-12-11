import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Download, ExternalLink, Share, Smartphone } from "lucide-react";

export function InstallAppButton() {
  const { t } = useTranslation();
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
      title: t("publicSite.install.iosTitle"),
      steps: [t("publicSite.install.iosStep1"), t("publicSite.install.iosStep2"), t("publicSite.install.iosStep3")],
      note: t("publicSite.install.iosNote"),
    };
    if (platform === "android") return {
      title: t("publicSite.install.androidTitle"),
      steps: [t("publicSite.install.androidStep1"), t("publicSite.install.androidStep2"), t("publicSite.install.androidStep3")],
      note: t("publicSite.install.androidNote"),
    };
    if (platform === "windows" || platform === "linux") return {
      title: t("publicSite.install.computerTitle"),
      steps: browser === "edge"
        ? [t("publicSite.install.edgeStep1"), t("publicSite.install.edgeStep2"), t("publicSite.install.edgeStep3")]
        : [t("publicSite.install.chromeStep1"), t("publicSite.install.chromeStep2"), t("publicSite.install.chromeStep3")],
      note: t("publicSite.install.computerNote"),
    };
    if (platform === "mac") return {
      title: t("publicSite.install.macTitle"),
      steps: browser === "safari"
        ? [t("publicSite.install.safariStep1"), t("publicSite.install.safariStep2"), t("publicSite.install.edgeStep3")]
        : [t("publicSite.install.macStep1"), t("publicSite.install.installApp"), t("publicSite.install.edgeStep3")],
      note: t("publicSite.install.macNote"),
    };
    return {
      title: t("publicSite.install.deviceTitle"),
      steps: [t("publicSite.install.openBrowserMenu"), t("publicSite.install.findInstall"), t("publicSite.install.edgeStep3")],
      note: t("publicSite.install.deviceNote"),
    };
  })();

  return <div className="flex flex-col items-start gap-2">
    <button type="button" onClick={install} aria-expanded={!installed && showGuide} aria-controls="orbita-install-guide"
      className={"inline-flex items-center justify-center gap-2 rounded-xl border px-5 py-3.5 font-semibold transition hover:bg-white/10 " + (installed ? "border-emerald-300/30 bg-emerald-300/10 text-emerald-100" : "border-cyan-200/30 bg-white/5 text-cyan-100")}>
      {installed ? <ExternalLink size={18} /> : installPrompt ? <Download size={18} /> : platform === "ios" ? <Share size={18} /> : <Smartphone size={18} />}
      {installed ? t("publicSite.install.goToApp") : installPrompt ? t("publicSite.install.installOrbita") : platform === "ios" ? t("publicSite.install.addIphone") : t("publicSite.install.installOrbita")}
    </button>
    {installed && <p className="inline-flex items-center gap-1.5 text-xs text-emerald-200"><Check size={14} /> {t("publicSite.install.alreadyInstalled")}</p>}
    {showGuide && !installed && !installPrompt && <section id="orbita-install-guide" aria-live="polite" className="w-full max-w-md rounded-xl border border-cyan-200/20 bg-[#101f31] p-4 text-sm text-slate-200 shadow-xl">
      <h3 className="font-semibold text-cyan-100">{guide.title}</h3>
      <ol className="mt-3 list-decimal space-y-2 pl-5">{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol>
      <p className="mt-3 text-xs leading-relaxed text-slate-400">{guide.note}</p>
      <button type="button" onClick={() => setShowGuide(false)} className="mt-3 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/5">{t("publicSite.install.closeGuide")}</button>
    </section>}
  </div>;
}
