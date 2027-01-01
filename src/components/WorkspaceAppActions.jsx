import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Download, ArrowLeftRight, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { workspaceAppRequest, workspaceAppUrl, workspaceManifestUrl } from "../domain/workspaceApp.js";
import { matchingInstallPrompt, takeInstallPrompt, workspaceInstallRequested, workspaceInstallUrl } from "../domain/workspaceInstall.js";

const InstallationContext = createContext(null);

function InstallDialog({ label, ready, available, busy, onInstall, onClose }) {
  const { t } = useTranslation();
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  return <dialog ref={dialog} aria-labelledby="workspace-install-title" onCancel={event => { event.preventDefault(); onClose(); }}
    className="m-auto w-[min(calc(100vw-2rem),26rem)] rounded-2xl border border-current/20 bg-surface p-5 text-ink shadow-xl backdrop:bg-black/50">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0"><h2 id="workspace-install-title" className="text-lg font-semibold">{t("workspaceInstall.title")}</h2>
        <p className="mt-1 break-words text-sm font-medium">{label}</p></div>
      <button type="button" aria-label={t("workspaceInstall.close")} onClick={onClose} className="grid size-9 shrink-0 place-items-center rounded-xl border border-current/20"><X size={18}/></button>
    </div>
    <p className="mt-4 text-sm" role="status" aria-live="polite">{busy ? t("workspaceInstall.waitingConfirmation") : available ? t("workspaceInstall.confirmBrowser") : ready ? t("workspaceInstall.waitingBrowser") : t("workspaceInstall.preparing")}</p>
    <button type="button" onClick={onInstall} disabled={busy} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-mist disabled:opacity-60">
      <Download size={18}/>{t("workspaceInstall.installNow")}
    </button>
    {!available && !busy && <details className="mt-4 rounded-lg border border-current/15 p-3 text-xs">
      <summary className="cursor-pointer font-medium">{t("workspaceInstall.noPrompt")}</summary>
      <p className="mt-2">{t("workspaceInstall.manual")}</p>
      <p className="mt-2">{t("workspaceInstall.alreadyInstalled")}</p>
    </details>}
    <button type="button" className="mt-3 w-full rounded-lg px-3 py-2 text-sm hover:bg-mist" onClick={onClose}>{t("workspaceInstall.later")}</button>
  </dialog>;
}

/** Persistent even when the seller menu is closed or the owner's sidebar is compact. */
export function WorkspaceAppInstallProvider({ role, tenant, name, store, children }) {
  const request = workspaceAppRequest(window.location);
  const dedicated = Boolean(role && request?.role === role && request.tenant === tenant);
  const manifest = workspaceManifestUrl(role, tenant, name, store);
  const target = workspaceInstallUrl(role, tenant, store);
  const other = workspaceAppUrl(role === "adm" ? "seller" : "adm", tenant, store);
  const label = "Órbita " + (role === "adm" ? "ADM" : "VENDAS") + " - " + String(name || "").trim().slice(0, 100);
  const [ready, setReady] = useState(false);
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [installed, setInstalled] = useState(() => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true);
  const [dialogOpen, setDialogOpen] = useState(() => dedicated && workspaceInstallRequested(window.location, role, tenant));
  useEffect(() => {
    if (!dedicated || !manifest) return;
    const sw = navigator.serviceWorker;
    let link;
    let active = true;
    const available = () => setAvailable(Boolean(matchingInstallPrompt(window, manifest)));
    const update = async () => {
      if (!active) return;
      try {
        const response = await fetch(manifest, { cache: "no-store" });
        if (!response.ok || (await response.json()).name !== label) throw Error("manifest");
        if (!active) return;
        link = document.querySelector('link[rel="manifest"]') || document.createElement("link");
        link.rel = "manifest";
        if (link.getAttribute("href") !== manifest) {
          // A prompt captured for an unrelated manifest is never reused.
          if (window.__orbitaInstallPromptManifest !== manifest) {
            window.__orbitaInstallPrompt = null;
            window.__orbitaInstallPromptManifest = null;
          }
          link.href = manifest;
        }
        if (!link.isConnected) document.head.append(link);
        document.title = label;
        document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute("content", label);
        document.querySelector('meta[name="application-name"]')?.setAttribute("content", label);
        setReady(true);
        available();
      } catch { if (active && !link) setReady(false); }
    };
    const done = () => { setInstalled(true); setDialogOpen(false); setAvailable(false); };
    window.addEventListener("orbita-install-prompt-ready", available);
    window.addEventListener("orbita-app-installed", done);
    sw?.addEventListener("controllerchange", update);
    update();
    return () => {
      active = false;
      sw?.removeEventListener("controllerchange", update);
      window.removeEventListener("orbita-install-prompt-ready", available);
      window.removeEventListener("orbita-app-installed", done);
      link?.remove();
      if (window.__orbitaInstallPromptManifest === manifest) takeInstallPrompt(window, manifest);
    };
  }, [dedicated, manifest, label]);
  // Consume the transient intent without putting it in the installed app's start URL.
  useEffect(() => {
    if (!dedicated || !workspaceInstallRequested(window.location, role, tenant)) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("install");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [dedicated, role, tenant]);

  async function install() {
    // prompt() must execute directly in this user gesture, not after an awaited
    // network request or delayed callback. The saved event is one-shot.
    const prompt = ready ? takeInstallPrompt(window, manifest) : null;
    if (!prompt) { setDialogOpen(true); return; }
    setAvailable(false);
    setBusy(true);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice?.outcome === "accepted") { setInstalled(true); setDialogOpen(false); }
      else setDialogOpen(false);
    } catch { setDialogOpen(true); }
    finally { setBusy(false); }
  }
  const value = target ? { role, target, other, dedicated, installed, install } : null;
  return <InstallationContext.Provider value={value}>
    {children}
    {dedicated && dialogOpen && !installed && <InstallDialog label={label} ready={ready} available={available} busy={busy} onInstall={install} onClose={() => setDialogOpen(false)}/>}
  </InstallationContext.Provider>;
}

/** Navigation actions only; never renders a card in the operational header. */
export function WorkspaceAppActions({ compact = false }) {
  const { t } = useTranslation();
  const app = useContext(InstallationContext);
  if (!app) return null;
  const label = t("workspaceInstall.installRole", { role: app.role === "adm" ? "ADM" : "VENDAS" });
  const otherLabel = t("workspaceInstall.openRole", { role: app.role === "adm" ? "VENDAS" : "ADM" });
  const style = `flex w-full min-w-0 items-center rounded-xl py-2.5 text-left text-sm hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${compact ? "justify-center px-2" : "gap-3 px-3"}`;
  const text = compact ? "sr-only" : "";
  return <>
    {!app.dedicated ? <a className={style} href={app.target} target="_blank" rel="noopener noreferrer" title={label} aria-label={label}><Download className="shrink-0" size={18}/><span className={text}>{label}</span></a>
      : !app.installed && <button type="button" className={style} onClick={app.install} title={label} aria-label={label}><Download className="shrink-0" size={18}/><span className={text}>{label}</span></button>}
    <a className={style} href={app.other} target="_blank" rel="noopener noreferrer" title={otherLabel} aria-label={otherLabel}><ArrowLeftRight className="shrink-0" size={18}/><span className={text}>{otherLabel}</span></a>
  </>;
}
