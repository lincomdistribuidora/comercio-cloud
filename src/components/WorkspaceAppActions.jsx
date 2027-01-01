import { useEffect, useState } from "react";
import { Download, ArrowLeftRight } from "lucide-react";
import { workspaceAppRequest, workspaceAppUrl, workspaceManifestUrl } from "../domain/workspaceApp.js";

export function WorkspaceAppActions({ role, tenant, name, store }) {
  const request = workspaceAppRequest(window.location);
  const dedicated = request?.role === role && request.tenant === tenant;
  const manifest = workspaceManifestUrl(role, tenant, name, store);
  const target = workspaceAppUrl(role, tenant, store);
  const other = workspaceAppUrl(role === "adm" ? "seller" : "adm", tenant, store);
  const label = "Órbita " + (role === "adm" ? "ADM" : "VENDAS") + " - " + String(name || "").trim().slice(0, 100);
  const [ready, setReady] = useState(false);
  const [prompt, setPrompt] = useState(null);
  const [guide, setGuide] = useState(false);
  const [installed, setInstalled] = useState(() => window.matchMedia("(display-mode: standalone)").matches);
  useEffect(() => {
    if (!dedicated || !manifest) return;
    const sw = navigator.serviceWorker;
    let link;
    let active = true;
    const update = async () => {
      if (!active) return;
      // In local/preview builds Vite can serve the manifest even before the worker
      // controls the page. On static hosting, wait for controllerchange and retry.
      try {
        const response = await fetch(manifest, { cache: "no-store" });
        if (!response.ok || (await response.json()).name !== label) throw Error("manifest");
        if (!active) return;
        link = document.querySelector('link[rel="manifest"]') || document.createElement("link");
        link.rel = "manifest";
        if (link.getAttribute("href") !== manifest) {
          window.__orbitaInstallPrompt = null;
          link.href = manifest;
        }
        if (!link.isConnected) document.head.append(link);
        document.title = label;
        document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute("content", label);
        document.querySelector('meta[name="application-name"]')?.setAttribute("content", label);
        setReady(true);
      } catch { if (active && !link) setReady(false); }
    };
    const available = () => setPrompt(window.__orbitaInstallPrompt || null);
    const done = () => { setInstalled(true); setGuide(false); setPrompt(null); };
    window.addEventListener("orbita-install-prompt-ready", available);
    window.addEventListener("orbita-app-installed", done);
    sw?.addEventListener("controllerchange", update);
    update();
    return () => {
      active = false; sw?.removeEventListener("controllerchange", update);
      window.removeEventListener("orbita-install-prompt-ready", available);
      window.removeEventListener("orbita-app-installed", done);
      link?.remove();
      window.__orbitaInstallPrompt = null;
    };
  }, [dedicated, manifest, label]);
  async function install() {
    if (!ready || !prompt) { setGuide(value => !value); return; }
    try { await prompt.prompt(); await prompt.userChoice; }
    catch { setGuide(true); }
    finally { window.__orbitaInstallPrompt = null; setPrompt(null); }
  }
  if (!target) return null;
  const style = "flex min-h-10 min-w-0 items-center justify-center gap-2 rounded-xl border border-slate-400/40 px-3 py-2 text-xs font-semibold";
  return <div className="flex min-w-0 flex-wrap items-center gap-2">
    {!dedicated ? <a className={style} href={target} target="_blank" rel="noopener noreferrer"><Download size={16}/> Instalar {role === "adm" ? "ADM" : "VENDAS"}</a>
      : !installed && <button type="button" className={style} onClick={install} aria-expanded={guide}><Download size={16}/> Instalar {role === "adm" ? "ADM" : "VENDAS"}</button>}
    <a className={style} href={other} target="_blank" rel="noopener noreferrer"><ArrowLeftRight size={16}/> Abrir {role === "adm" ? "VENDAS" : "ADM"}</a>
    {guide && <div role="status" className="basis-full rounded-xl border border-current/20 bg-surface p-3 text-xs">
      <b>{label}</b>
      <p className="mt-1">{!ready ? "Aguarde o carregamento do aplicativo e recarregue esta janela. Para testar a instalação, use a versão compilada com service worker ativo." : "No Chrome ou Edge, use o menu do navegador para instalar este aplicativo. No Safari, use Adicionar à Tela de Início. O nome exibido pode ser abreviado pelo sistema."}</p>
      <button className="mt-2 underline" onClick={() => setGuide(false)}>Fechar</button>
    </div>}
  </div>;
}
