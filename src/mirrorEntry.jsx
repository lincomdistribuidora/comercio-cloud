import { initializeMirror } from "./infrastructure/mirrorSession.js";
import { createRoot } from "react-dom/client";
import { Suspense, useEffect, useState } from "react";
import "./index.css";

// Browser-level and adapter-level isolation. No persistent user data, auth,
// service worker or real Firebase instance are available to the frame.
const storage=()=>{const map=new Map();return {get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(String(k))??null,setItem:(k,v)=>map.set(String(k),String(v)),removeItem:k=>map.delete(String(k)),clear:()=>map.clear()};};
const root=document.getElementById("root");
function MirrorApp({App}){
  const [preview,setPreview]=useState(location.hash!=="#/app");
  useEffect(()=>{const change=()=>setPreview(location.hash!=="#/app");window.addEventListener("hashchange",change);return()=>window.removeEventListener("hashchange",change);},[]);
  return <>{preview&&<button type="button" className="fixed top-2 left-2 z-[100] rounded-lg bg-amber-900 p-2 text-white" onClick={()=>{location.hash="#/app";}}>Voltar ao painel simulado</button>}<App/></>;
}
if(window.parent!==window&&window.name.startsWith("orbita-mirror-")){
  let started=false;
  Object.defineProperty(window,"localStorage",{value:storage()});
  Object.defineProperty(window,"sessionStorage",{value:storage()});
  Object.defineProperty(window,"indexedDB",{value:undefined});
  // Keep public store links in this isolated document. Other external links
  // (WhatsApp, payments, real login and support) cannot leave the laboratory.
  document.addEventListener("click",event=>{
    const a=event.target.closest?.("a[href]");if(!a)return;
    const url=new URL(a.href,location.href);
    if(url.protocol==="blob:"&&a.hasAttribute("download"))return;
    event.preventDefault();
    if(url.origin===location.origin&&/^#\/[^/]+\/[^/]+\/home(?:[/?]|$)/.test(url.hash)){location.hash=url.hash;return;}
    if(url.origin===location.origin&&url.hash==="#/app"){location.hash="#/app";return;}
  },true);
  window.addEventListener("message",async event=>{
    if(started||event.source!==window.parent||event.origin!==location.origin||event.data?.type!=="orbita-mirror-snapshot"||event.data?.nonce!==window.name)return;
    started=true;
    try{
      initializeMirror(event.data.snapshot);
      location.hash="#/app";
      await import("./i18n");
      const [{default:App},{FontScaleProvider,FontScaleQuickAccess}]=await Promise.all([import("./App.jsx"),import("./components/FontScale.jsx")]);
      createRoot(root).render(<FontScaleProvider><Suspense fallback={<p>Carregando área de trabalho...</p>}><MirrorApp App={App}/></Suspense><FontScaleQuickAccess/></FontScaleProvider>);
      window.parent.postMessage({type:"orbita-mirror-loaded",nonce:window.name},location.origin);
    }catch(error){root.textContent="Não foi possível abrir a cópia: "+error.message;}
  });
  window.parent.postMessage({type:"orbita-mirror-ready",nonce:window.name},location.origin);
}else root.textContent="Abra o espelho pelo painel da administração.";
