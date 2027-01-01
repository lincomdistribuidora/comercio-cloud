import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Download, ArrowLeftRight, CheckCircle2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { workspaceAppIdentity, workspaceAppRequest, workspaceAppUrl, workspaceManifestUrl } from "../domain/workspaceApp.js";
import { alternativeLocalInstallUrl, matchingInstallPrompt, takeInstallPrompt, workspaceInstallationStatus, workspaceInstallRequested, workspaceInstallUrl } from "../domain/workspaceInstall.js";

const InstallationContext = createContext(null);
const roles = ["adm", "seller"];
const roleName = role => role === "adm" ? "ADM" : "VENDAS";

function InstallDialog({ app, ready, available, busy, legacy, failure, onInstall, onClose }) {
  const { t } = useTranslation();
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  return <dialog ref={dialog} aria-labelledby="workspace-install-title" onCancel={event => { event.preventDefault(); onClose(); }}
    className="m-auto max-h-[calc(100dvh-2rem)] w-[min(calc(100vw-2rem),26rem)] overflow-y-auto rounded-2xl border border-current/20 bg-surface p-5 text-ink shadow-xl backdrop:bg-black/50">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0"><h2 id="workspace-install-title" className="text-lg font-semibold">{t("workspaceInstall.title")}</h2>
        <p className="mt-1 break-words text-sm font-medium">{app.label}</p></div>
      <button type="button" aria-label={t("workspaceInstall.close")} onClick={onClose} className="grid size-9 shrink-0 place-items-center rounded-xl border border-current/20"><X size={18}/></button>
    </div>
    <p className="mt-4 text-sm" role="status" aria-live="polite">{busy ? t("workspaceInstall.waitingConfirmation") : failure ? t("workspaceInstall.failed") : available ? t("workspaceInstall.confirmBrowser") : legacy ? t("workspaceInstall.legacyDetected") : ready ? t("workspaceInstall.waitingBrowser") : t("workspaceInstall.preparing")}</p>
    {app.dedicated || available ? <button type="button" onClick={onInstall} disabled={busy || !available} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-mist disabled:opacity-60">
      <Download size={18}/>{t("workspaceInstall.installNow")}
    </button> : <a className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-mist" href={app.target} target="_blank" rel="noopener noreferrer" onClick={onClose}>{t("workspaceInstall.openInstallWindow")}</a>}
    {!busy && (!available || failure || legacy) && <details open={legacy || failure || undefined} className="mt-4 rounded-lg border border-current/15 p-3 text-xs">
      <summary className="cursor-pointer font-medium">{t("workspaceInstall.noPrompt")}</summary>
      <p className="mt-2">{t("workspaceInstall.manual")}</p>
      <p className="mt-2">{t("workspaceInstall.legacyHelp")}</p>
      {app.alternative && <a className="mt-3 block font-semibold underline" href={app.alternative} target="_blank" rel="noopener noreferrer">{t("workspaceInstall.localAlternative")}</a>}
      {failure && !app.dedicated && available && <a className="mt-3 block font-semibold underline" href={app.target} target="_blank" rel="noopener noreferrer" onClick={onClose}>{t("workspaceInstall.openInstallWindow")}</a>}
    </details>}
    <button type="button" className="mt-3 w-full rounded-lg px-3 py-2 text-sm hover:bg-mist" onClick={onClose}>{t("workspaceInstall.later")}</button>
  </dialog>;
}

/** Persistent while the authenticated company remains active, including when menus are closed. */
export function WorkspaceAppInstallProvider({ role, tenant, name, store, children }) {
  const request = workspaceAppRequest(window.location);
  const dedicated = Boolean(role && request?.role === role && request.tenant === tenant);
  const manifest = workspaceManifestUrl(role, tenant, name, store);
  const supportsDirect = typeof navigator.install === "function";
  const [ready, setReady] = useState(false);
  const [available, setAvailable] = useState(false);
  const [busyRole, setBusyRole] = useState("");
  const [confirmed, setConfirmed] = useState({});
  const [legacy, setLegacy] = useState(false);
  const [failure, setFailure] = useState(false);
  const [dialogRole, setDialogRole] = useState(() => dedicated && workspaceInstallRequested(window.location, role, tenant) ? role : "");
  const channel = useRef(null);
  const pendingRole = useRef("");
  const lastNativeRole = useRef("");
  // Positive browser confirmation only, never an assumption based on standalone
  // display mode (an older, wider-scope app could have opened this page).
  useEffect(() => {
    if (!role || !tenant || typeof BroadcastChannel !== "function") return;
    const instance = new BroadcastChannel("orbita:workspace-install");
    channel.current = instance;
    instance.onmessage = event => {
      const { id, installedRole } = event.data || {};
      if (roles.includes(installedRole) && id === workspaceAppIdentity(installedRole, tenant)) {
        setConfirmed(current => ({ ...current, [installedRole]: true }));
      }
    };
    return () => { channel.current = null; instance.close(); };
  }, [role, tenant]);
  useEffect(() => {
    if (!dedicated || !manifest) return;
    const sw = navigator.serviceWorker;
    let link, retry;
    let active = true;
    const onPrompt = () => setAvailable(Boolean(matchingInstallPrompt(window, manifest)));
    const report = () => {
      setConfirmed(current => ({ ...current, [role]: true }));
      setDialogRole(current => current === role ? "" : current);
      setAvailable(false);
      channel.current?.postMessage({ id: workspaceAppIdentity(role, tenant), installedRole: role });
    };
    const detect = async () => {
      if (!active || !link?.isConnected || typeof navigator.getInstalledRelatedApps !== "function") return;
      try {
        const result = workspaceInstallationStatus(await navigator.getInstalledRelatedApps(), role, tenant, name, store, window.location.origin);
        if (!active) return;
        setLegacy(result.legacy);
        if (result.installed) report();
      } catch { /* Browser doesn't support the check on this device. */ }
    };
    const update = async () => {
      if (!active) return;
      const label = "Órbita " + roleName(role) + " - " + String(name || "").trim().slice(0, 100);
      try {
        const response = await fetch(manifest, { cache: "no-store" });
        if (!response.ok) throw Error("manifest");
        const content = await response.json();
        if (content.name !== label || content.id !== workspaceAppIdentity(role, tenant)) throw Error("manifest");
        if (!active) return;
        link = document.querySelector('link[rel="manifest"]') || document.createElement("link");
        link.rel = "manifest";
        if (link.getAttribute("href") !== manifest) {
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
        onPrompt();
        detect();
        clearTimeout(retry);
        retry = setTimeout(detect, 1000);
      } catch { if (active && !link) setReady(false); }
    };
    // Cross-app native installation can fire appinstalled for the target.
    // Do not mark the current app installed if another role was requested.
    const done = () => {
      if (link?.getAttribute("href") === manifest && (pendingRole.current === role || (!pendingRole.current && (!lastNativeRole.current || lastNativeRole.current === role)))) report();
      else detect();
    };
    window.addEventListener("orbita-install-prompt-ready", onPrompt);
    window.addEventListener("orbita-app-installed", done);
    window.addEventListener("focus", detect);
    sw?.addEventListener("controllerchange", update);
    update();
    return () => {
      active = false;
      clearTimeout(retry);
      sw?.removeEventListener("controllerchange", update);
      window.removeEventListener("orbita-install-prompt-ready", onPrompt);
      window.removeEventListener("orbita-app-installed", done);
      window.removeEventListener("focus", detect);
      link?.remove();
      if (window.__orbitaInstallPromptManifest === manifest) takeInstallPrompt(window, manifest);
    };
  }, [dedicated, manifest, role, tenant, name, store]);
  useEffect(() => {
    if (!dedicated || !workspaceInstallRequested(window.location, role, tenant)) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("install");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [dedicated, role, tenant]);

  const apps = role && tenant ? Object.fromEntries(roles.map(targetRole => [targetRole, {
    role: targetRole,
    dedicated: dedicated && role === targetRole,
    label: "Órbita " + roleName(targetRole) + " - " + String(name || "").trim().slice(0, 100),
    manifest: workspaceManifestUrl(targetRole, tenant, name, store),
    target: workspaceInstallUrl(targetRole, tenant, store),
    open: workspaceAppUrl(targetRole, tenant, store),
    alternative: alternativeLocalInstallUrl(window.location, targetRole, tenant, store),
    installed: confirmed[targetRole] === true,
  }])) : {};
  async function install(targetRole) {
    const app = apps[targetRole];
    if (!app?.manifest || app.installed || pendingRole.current || (role !== "adm" && targetRole !== role)) return;
    setFailure(false);
    const prompt = app.dedicated && ready ? takeInstallPrompt(window, app.manifest) : null;
    if (!supportsDirect && !prompt) { setDialogRole(targetRole); return; }
    // Invoke native UI within the actual click, before any await.
    pendingRole.current = targetRole;
    lastNativeRole.current = targetRole;
    setBusyRole(targetRole);
    setAvailable(false);
    try {
      if (prompt) {
        await prompt.prompt();
        if ((await prompt.userChoice)?.outcome !== "accepted") { setDialogRole(""); return; }
      } else {
        await navigator.install({ manifest: new URL(app.manifest, window.location.origin).href,
          manifestId: new URL(workspaceAppIdentity(targetRole, tenant), window.location.origin).href });
      }
      setConfirmed(current => ({ ...current, [targetRole]: true }));
      channel.current?.postMessage({ id: workspaceAppIdentity(targetRole, tenant), installedRole: targetRole });
      setDialogRole("");
    } catch {
      setFailure(true);
      setAvailable(Boolean(matchingInstallPrompt(window, manifest)));
      setDialogRole(targetRole);
    } finally {
      pendingRole.current = "";
      setBusyRole("");
    }
  }
  const selected = apps[dialogRole];
  const value = role && apps[role]?.target ? { role, apps, install, supportsDirect, legacy, busyRole } : null;
  return <InstallationContext.Provider value={value}>
    {children}
    {selected && !selected.installed && <InstallDialog key={dialogRole} app={selected} ready={selected.dedicated && ready}
      available={supportsDirect || (selected.dedicated && available)} busy={busyRole === dialogRole} legacy={legacy}
      failure={failure} onInstall={() => install(dialogRole)} onClose={() => { setDialogRole(""); setFailure(false); }}/>}
  </InstallationContext.Provider>;
}

/** Only owners can request installation of both roles. Opening ADM from VENDAS still requires an authorized owner login. */
export function WorkspaceAppActions({ compact = false }) {
  const { t } = useTranslation();
  const context = useContext(InstallationContext);
  if (!context) return null;
  const { role, apps, supportsDirect, install, legacy, busyRole } = context;
  const style = `flex w-full min-w-0 items-center rounded-xl py-2.5 text-left text-sm hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${compact ? "justify-center px-2" : "gap-3 px-3"}`;
  const text = compact ? "sr-only" : "";
  return <>
    {(role === "adm" ? roles : ["seller", "adm"]).map(targetRole => {
      const app = apps[targetRole];
      const allowInstall = role === "adm" || role === targetRole;
      const label = t("workspaceInstall.installRole", { role: roleName(targetRole) });
      const openLabel = t("workspaceInstall.openRole", { role: roleName(targetRole) });
      const installedLabel = t("workspaceInstall.installedRole", { role: roleName(targetRole) });
      return <div key={targetRole} className="min-w-0">
        {allowInstall && (app.installed ? <div className={style + " text-emerald-600 dark:text-emerald-400"} role="status" title={installedLabel}><CheckCircle2 className="shrink-0" size={18}/><span className={text}>{installedLabel}</span></div>
          : app.dedicated || supportsDirect ? <button type="button" className={style} onClick={() => install(targetRole)} disabled={Boolean(busyRole)} title={label} aria-label={label}><Download className="shrink-0" size={18}/><span className={text}>{label}</span></button>
          : <a className={style} href={app.target} target="_blank" rel="noopener noreferrer" title={label} aria-label={label}><Download className="shrink-0" size={18}/><span className={text}>{label}</span></a>)}
        {(!app.dedicated || app.installed) && <a className={style} href={app.open} target="_blank" rel="noopener noreferrer" title={openLabel} aria-label={openLabel}><ArrowLeftRight className="shrink-0" size={18}/><span className={text}>{openLabel}</span></a>}
      </div>;
    })}
    {legacy && !compact && <p className="px-3 py-2 text-xs text-amber-600 dark:text-amber-300">{t("workspaceInstall.legacyDetected")}</p>}
  </>;
}
