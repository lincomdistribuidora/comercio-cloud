import { useEffect, useRef, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { Bell, MessageCircle } from "lucide-react";
import { firebase, isFirebase } from "../infrastructure/firebase";
import { requestStudioNavigation } from "../application/studioNavigation";
import { NotificationPreferences } from "./NotificationPreferences";
import { markSupportTicketsSeen, shouldShowSupportShortcut, unreadSupportTickets } from "../domain/supportIndicator";

function seenKey(uid) { return `orbita:support-ticket-seen:${uid}`; }
function readSeen(uid) {
  try {
    const value = JSON.parse(localStorage.getItem(seenKey(uid)) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}

export function NotificationControls({ user, tenantId = "" }) {
  const [supportState, setSupportState] = useState({ uid: "", tickets: [], seenByTicket: {} });
  const [notificationOpen, setNotificationOpen] = useState(false);
  const notificationDetailsRef = useRef(null);

  useEffect(() => {
    if (!notificationOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (notificationDetailsRef.current && !notificationDetailsRef.current.contains(event.target)) {
        notificationDetailsRef.current.open = false;
        setNotificationOpen(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        notificationDetailsRef.current?.removeAttribute("open");
        setNotificationOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick, true);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick, true);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [notificationOpen]);

  useEffect(() => {
    if (!isFirebase || !user?.uid) return undefined;
    let active = true;
    const refreshTickets = async () => {
      try {
        const { data } = await httpsCallable(firebase.functions, "supportTickets")({ action: "list" });
        if (!active) return;
        setSupportState({
          uid: user.uid,
          tickets: Array.isArray(data?.tickets) ? data.tickets : [],
          seenByTicket: readSeen(user.uid),
        });
      } catch {
        if (active) setSupportState((current) => current.uid === user.uid ? { ...current, tickets: [] } : current);
      }
    };
    void refreshTickets();
    const timer = window.setInterval(refreshTickets, 60_000);
    window.addEventListener("focus", refreshTickets);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshTickets);
    };
  }, [user?.uid]);

  if (!isFirebase || !user?.uid) return null;
  const currentSupportState = supportState.uid === user.uid
    ? supportState
    : { tickets: [], seenByTicket: {} };
  const { tickets, seenByTicket } = currentSupportState;
  const unread = unreadSupportTickets(tickets, seenByTicket);
  const showSupport = shouldShowSupportShortcut(tickets, seenByTicket);

  function openSupport() {
    requestStudioNavigation(()=>{
    const nextSeen = markSupportTicketsSeen(tickets, seenByTicket);
    try {
      localStorage.setItem(seenKey(user.uid), JSON.stringify(nextSeen));
    } catch {
      // A atualização em memória ainda vale para esta sessão se o navegador bloquear o armazenamento.
    }
    setSupportState((current) => ({ ...current, uid: user.uid, seenByTicket: nextSeen }));
    window.location.assign(`/#/suporte?tenantId=${encodeURIComponent(tenantId)}`);
    });
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      <details ref={notificationDetailsRef} className="relative" onToggle={(event) => setNotificationOpen(event.currentTarget.open)}>
        <summary
          aria-label="Notificações do Órbita"
          aria-expanded={notificationOpen}
          title="Notificações do Órbita"
          className={`flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-xl border transition-colors dark:border-slate-700 ${notificationOpen ? "border-brand bg-brand/10 text-brand ring-2 ring-brand/30" : "border-slate-200"}`}
        >
          <Bell size={17} />
        </summary>
        <div className="absolute right-0 top-12 z-[120] max-h-[min(80vh,42rem)] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-slate-200 bg-surface p-3 shadow-2xl dark:border-slate-700">
          <NotificationPreferences compact />
        </div>
      </details>
      {showSupport && (
        <button
          type="button"
          onClick={openSupport}
          aria-label={unread.length ? `Abrir suporte: ${unread.length} atualização(ões) não lida(s)` : "Abrir suporte"}
          title={unread.length ? `${unread.length} atualização(ões) de suporte não lida(s)` : "Chamados de suporte em andamento"}
          className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${unread.length ? "animate-pulse border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200" : "border-slate-200 dark:border-slate-700"}`}
        >
          <MessageCircle size={17} />
          {unread.length > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">{unread.length}</span>}
        </button>
      )}
    </div>
  );
}
