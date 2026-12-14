import { useCallback, useEffect, useState } from "react";
import { getApp } from "firebase/app";
import { httpsCallable } from "firebase/functions";
import { firebase, isFirebase } from "../infrastructure/firebase";
import { Bell, BellOff, Check, LoaderCircle, Volume2, VolumeX } from "lucide-react";
import { getOrbitFeedbackPreferences, saveOrbitFeedbackPreferences, playOrbitSound } from "../application/orbitFeedback";

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY || "";
const USE_EMULATORS = import.meta.env.VITE_USE_EMULATORS === "true";
function localDeviceKey() { return `orbita:emulator-notifications:${firebase.auth?.currentUser?.uid || "anonymous"}`; }
function localDeviceEnabled() { try { return localStorage.getItem(localDeviceKey()) === "true"; } catch { return false; } }
const DEFAULTS = { platform: true, products: true, support: true, billing: true, sales: true };
const OPTIONS = [
  ["platform", "Avisos importantes da plataforma"],
  ["products", "Novidades e novos módulos"],
  ["support", "Atualizações dos meus chamados"],
  ["billing", "Planos e pagamentos"],
  ["sales", "Consultas comerciais"],
];
const notify = (action) => httpsCallable(firebase.functions, "notificationCenter")(action);

function isStandalone() {
  return window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
}
function isAppleMobile() {
  const ua = navigator.userAgent || "";
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

export function NotificationPreferences({ compact = false, supportOnly = false }) {
  const [supported, setSupported] = useState(null);
  const [permission, setPermission] = useState(() => typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  const [categories, setCategories] = useState(DEFAULTS);
  const [enabledDevices, setEnabledDevices] = useState(0);
  const [currentDeviceEnabled, setCurrentDeviceEnabled] = useState(false);
  const [deviceToken, setDeviceToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [feedbackPreferences, setFeedbackPreferences] = useState(() => getOrbitFeedbackPreferences());
  const visibleOptions = supportOnly ? OPTIONS.filter(([key]) => key === "support") : OPTIONS;

  const readDeviceToken = useCallback(async () => {
    if (USE_EMULATORS || !VAPID_KEY || typeof Notification === "undefined" || Notification.permission !== "granted" || !("serviceWorker" in navigator)) return "";
    try {
      const messagingSdk = await import("firebase/messaging");
      if (!(await messagingSdk.isSupported())) return "";
      const registration = await navigator.serviceWorker.getRegistration("/");
      if (!registration) return "";
      return await messagingSdk.getToken(messagingSdk.getMessaging(getApp()), {
        vapidKey: VAPID_KEY,
        serviceWorkerRegistration: registration,
      });
    } catch { return ""; }
  }, []);

  const refresh = useCallback(async () => {
    if (!isFirebase || typeof Notification === "undefined") return;
    try {
      const token = USE_EMULATORS ? "" : await readDeviceToken();
      setDeviceToken(token);
      const { data } = await notify({ action: "status", token });
      const localEnabled = USE_EMULATORS && localDeviceEnabled();
      setCategories({ ...DEFAULTS, ...(data.categories || {}) });
      setEnabledDevices(USE_EMULATORS ? Math.max(data.enabledDevices || 0, localEnabled ? 1 : 0) : data.enabledDevices || 0);
      setCurrentDeviceEnabled(USE_EMULATORS ? localEnabled : data.currentDeviceEnabled === true);
    } catch (e) {
      setError(e.message || "Não foi possível carregar suas preferências.");
    }
  }, [readDeviceToken]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!isFirebase || typeof Notification === "undefined" || !("serviceWorker" in navigator)) {
        setSupported(false);
        return;
      }
      if (USE_EMULATORS) {
        if (active) setSupported(true);
        await refresh();
        return;
      }
      try {
        const sdk = await import("firebase/messaging");
        const ok = await sdk.isSupported();
        if (active) setSupported(ok);
      } catch {
        if (active) setSupported(false);
      }
      await refresh();
    })();
    return () => { active = false; };
  }, [refresh]);

  useEffect(() => {
    if (USE_EMULATORS || !currentDeviceEnabled || !supported) return undefined;
    let unsubscribe = () => {};
    let active = true;
    (async () => {
      try {
        const sdk = await import("firebase/messaging");
        if (!(await sdk.isSupported())) return;
        unsubscribe = sdk.onMessage(sdk.getMessaging(getApp()), (payload) => {
          if (!active || Notification.permission !== "granted") return;
          const title = payload.notification?.title || "Órbita";
          const body = payload.notification?.body || "Você tem um novo aviso.";
          const link = payload.data?.link || "/#/home";
          navigator.serviceWorker.ready.then((registration) => registration.showNotification(title, {
            body, icon: "/orbita-icon-192.png", badge: "/orbita-icon-192.png",
            data: { link: link.startsWith("/") && !link.startsWith("//") ? link : "/#/home" },
          }));
        });
      } catch { /* Best-effort local operation; continue with the safe fallback. */ }
    })();
    return () => { active = false; unsubscribe(); };
  }, [currentDeviceEnabled, supported]);

  function updateFeedbackPreferences(patch) {
    const next = saveOrbitFeedbackPreferences(patch);
    setFeedbackPreferences(next);
  }

  async function setBrowserNotifications(enabled) {
    if (!enabled) {
      updateFeedbackPreferences({ browserNotifications: false });
      setNotice("");
      setError("");
      return;
    }
    if (typeof Notification === "undefined") {
      setError("Este navegador não oferece notificações.");
      return;
    }
    try {
      const result = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      setPermission(result);
      if (result === "granted") {
        updateFeedbackPreferences({ browserNotifications: true });
        setNotice("Avisos do Órbita permitidos neste navegador.");
        setError("");
      } else {
        updateFeedbackPreferences({ browserNotifications: false });
        setError(result === "denied"
          ? "A permissão está bloqueada. Altere-a nas configurações do site no navegador."
          : "A permissão para avisos não foi concedida.");
      }
    } catch (e) {
      setError(e.message || "Não foi possível solicitar a permissão do navegador.");
    }
  }

  async function enable() {
    setBusy(true); setError(""); setNotice("");
    try {
      if (!isFirebase) throw new Error("Notificações precisam de uma sessão do Firebase.");
      if (!supported) throw new Error("Este navegador não oferece suporte a notificações push.");
      if (!USE_EMULATORS && !VAPID_KEY) throw new Error("Configure VITE_FIREBASE_VAPID_KEY com a chave pública Web Push do Firebase.");
      if (isAppleMobile() && !isStandalone()) {
        setNotice("No iPhone/iPad, primeiro adicione o Órbita à Tela de Início e abra pelo ícone. Depois volte aqui para permitir os avisos.");
        return;
      }
      const granted = await Notification.requestPermission();
      setPermission(granted);
      if (granted !== "granted") throw new Error(granted === "denied"
        ? "A permissão está bloqueada no navegador. Altere-a nas configurações do site."
        : "Permita as notificações no aviso do navegador para concluir.");
      if (USE_EMULATORS) {
        try { localStorage.setItem(localDeviceKey(), "true"); } catch { /* Best-effort local operation; continue with the safe fallback. */ }
        setCurrentDeviceEnabled(true);
        setEnabledDevices((count) => Math.max(count, 1));
        setNotice("Permissão do navegador ativada neste teste local. O envio push real continua disponível no ambiente publicado.");
        return;
      }
      const sdk = await import("firebase/messaging");
      const registration = await navigator.serviceWorker.getRegistration("/") || await navigator.serviceWorker.register("/sw.js");
      const token = await sdk.getToken(sdk.getMessaging(getApp()), { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration });
      if (!token) throw new Error("O Firebase não gerou um token para este dispositivo.");
      const { data } = await notify({ action: "register", token });
      setDeviceToken(token);
      setCurrentDeviceEnabled(true);
      setEnabledDevices((count) => Math.max(count, 1));
      setNotice("Notificações ativadas neste dispositivo. Você pode alterar as categorias ou desativá-las quando quiser.");
      if (Array.isArray(data.roles)) setError("");
    } catch (e) {
      setError(e.message || "Não foi possível ativar as notificações.");
    } finally {
      setBusy(false);
      await refresh();
    }
  }

  async function disable() {
    setBusy(true); setError(""); setNotice("");
    try {
      if (USE_EMULATORS) {
        try { localStorage.setItem(localDeviceKey(), "false"); } catch { /* Best-effort local operation; continue with the safe fallback. */ }
      } else {
        const token = deviceToken || await readDeviceToken();
        if (token) {
        await notify({ action: "unregister", token });
        const sdk = await import("firebase/messaging");
        await sdk.deleteToken(sdk.getMessaging(getApp()));
        }
      }
      setCurrentDeviceEnabled(false);
      setDeviceToken("");
      setEnabledDevices((count) => Math.max(0, count - 1));
      setNotice("Notificações desativadas neste dispositivo. Os outros dispositivos da sua conta não foram alterados.");
    } catch (e) {
      setError(e.message || "Não foi possível desativar as notificações neste dispositivo.");
    } finally { setBusy(false); }
  }

  async function saveCategories() {
    setBusy(true); setError(""); setNotice("");
    try {
      const { data } = await notify({ action: "preferences", categories });
      setCategories({ ...DEFAULTS, ...(data.categories || {}) });
      setNotice("Preferências de alertas salvas.");
    } catch (e) { setError(e.message || "Não foi possível salvar suas preferências."); }
    finally { setBusy(false); }
  }

  const iosNeedsInstall = isAppleMobile() && !isStandalone();
  const statusText = currentDeviceEnabled
    ? "Push ativo neste dispositivo"
    : permission === "denied"
      ? "Bloqueadas nas configurações do navegador"
      : enabledDevices
        ? "Push ativo em " + enabledDevices + " dispositivo(s) da sua conta"
        : "Push ainda não ativado neste dispositivo";

  return <section className={compact ? "space-y-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700" : "space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6"}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <Bell className="mt-1 shrink-0 text-cyan-600 dark:text-cyan-300" size={20}/>
        <div><h2 className="font-semibold">{supportOnly ? "Notificações dos chamados" : "Notificações do Órbita"}</h2><p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{supportOnly ? "Ative os avisos de respostas e mudanças de situação dos seus chamados." : "Configure avisos push enviados pela sua conta Órbita e escolha as categorias que deseja receber."}</p></div>
      </div>
      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold dark:bg-slate-800">{statusText}</span>
    </div>
    {!isFirebase && <p className="text-sm text-amber-700 dark:text-amber-300">Entre em uma conta Órbita conectada ao Firebase para gerenciar alertas.</p>}
    {iosNeedsInstall && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">No iPhone/iPad, adicione o site à Tela de Início e abra o aplicativo pelo ícone antes de permitir notificações.</p>}
    {supported === false && isFirebase && <p role="status" className="text-sm text-amber-700 dark:text-amber-300">Este navegador ou dispositivo não oferece o serviço de notificações push usado pelo Órbita.</p>}
    {!VAPID_KEY && isFirebase && !USE_EMULATORS && <p className="text-xs text-slate-500">A ativação ficará disponível depois que a administração configurar a chave Web Push do Firebase.</p>}
    {USE_EMULATORS && isFirebase && <p className="text-xs text-slate-500">No emulador local, você pode testar a permissão do navegador; o envio push real continua ativo no ambiente publicado.</p>}
    {supported && (USE_EMULATORS || VAPID_KEY) && <div className="flex flex-wrap gap-2">
      {currentDeviceEnabled
        ? <button type="button" disabled={busy} onClick={disable} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"><BellOff size={16}/>{busy ? "Salvando…" : "Desativar notificações push"}</button>
        : <button type="button" disabled={busy || iosNeedsInstall} onClick={enable} className="inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-50">{busy ? <LoaderCircle size={16} className="animate-spin"/> : <Bell size={16}/>}Ativar notificações push da conta</button>}
      {currentDeviceEnabled && <span className="inline-flex items-center gap-1 self-center text-xs text-emerald-700 dark:text-emerald-300"><Check size={14}/>Permissão concedida</span>}
    </div>}
    <div className="space-y-3 rounded-xl border border-cyan-200/70 bg-cyan-50/60 p-3 dark:border-cyan-900 dark:bg-cyan-950/20">
      <div className="flex items-center gap-2 font-semibold"><Bell size={16}/>Avisos e sons das ações</div>
      <p className="text-xs leading-5 text-slate-600 dark:text-slate-300">As mensagens continuam no Órbita. Com a permissão do navegador, os avisos também aparecem quando a aba fica em segundo plano.</p>
      <div className="space-y-2">
        <label className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white/70 px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900/60">
          <input type="checkbox" checked={feedbackPreferences.browserNotifications} onChange={(event) => { void setBrowserNotifications(event.target.checked); }}/>
          <span className="min-w-0 flex-1 text-sm">Avisos do navegador para eventos do Órbita</span>
          {feedbackPreferences.browserNotifications && <span className="shrink-0 text-xs font-medium text-emerald-700 dark:text-emerald-300">Ativos</span>}
        </label>
        <label className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white/70 px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900/60">
          <input type="checkbox" checked={feedbackPreferences.soundsEnabled} onChange={(event) => updateFeedbackPreferences({ soundsEnabled: event.target.checked })}/>
          {feedbackPreferences.soundsEnabled ? <Volume2 size={16} className="shrink-0"/> : <VolumeX size={16} className="shrink-0"/>}
          <span className="min-w-0 flex-1 text-sm">Sons do Órbita</span>
          <span className="shrink-0 text-xs text-slate-500">{feedbackPreferences.soundsEnabled ? "Ativos" : "Desativados"}</span>
        </label>
      </div>
      <fieldset className="space-y-2" disabled={!feedbackPreferences.soundsEnabled}>
        <legend className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-300">Sons por evento</legend>
        {[["suggestion", "Nova sugestão"], ["success", "Cadastro concluído"], ["error", "Falha ou erro"]].map(([key, label]) => (
          <div key={key} className="flex min-h-11 items-center gap-3 rounded-lg border border-slate-200 bg-white/70 px-3 py-2 dark:border-slate-700 dark:bg-slate-900/60">
            <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
              <input className="shrink-0" type="checkbox" checked={feedbackPreferences.sounds?.[key] !== false} onChange={(event) => updateFeedbackPreferences({ sounds: { [key]: event.target.checked } })}/>
              <span className="min-w-0">{label}</span>
            </label>
            <button type="button" aria-label={`Ouvir som: ${label}`} title={`Ouvir som: ${label}`} onClick={() => playOrbitSound(key)} className="shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">Ouvir</button>
          </div>
        ))}
      </fieldset>
      {permission === "denied" && <p className="text-xs text-amber-700 dark:text-amber-300">O navegador bloqueou as notificações. Reative-as nas permissões do site e depois marque a opção acima.</p>}
    </div>
    <fieldset className="grid gap-2 sm:grid-cols-2" disabled={busy || !isFirebase}>
      <legend className="mb-2 text-sm font-semibold">Quais alertas você quer receber?</legend>
      {visibleOptions.map(([key, label]) => <label key={key} className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
        <input type="checkbox" checked={categories[key] !== false} onChange={(event) => setCategories((value) => ({ ...value, [key]: event.target.checked }))}/>
        <span>{label}</span>
      </label>)}
    </fieldset>
    <button type="button" disabled={busy || !isFirebase} onClick={saveCategories} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800">{busy ? "Salvando…" : supportOnly ? "Salvar avisos de suporte" : "Salvar preferências"}</button>
    {notice && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{notice}</p>}
    {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p>}
  </section>;
}
