import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { workspaceSearchPosition } from "../domain/workspaceSearchPosition.js";
import "./WorkspaceNavigator.css";
import { useTranslation } from "react-i18next";
import { ChevronRight, Search, X } from "lucide-react";
import { searchWorkspacePages, usabilityLanguage } from "../domain/workspaceUsability.js";

const copy = [
  {
    search: "Buscar no menu", placeholder: "Ex.: produto, estoque ou pagamento", title: "Encontrar uma tela",
    all: "Telas disponíveis", none: "Nenhuma tela encontrada. Tente outro termo.",
    workspace: "Área de trabalho", guide: "Como usar esta tela", close: "Fechar",
    sellerSale: "Tela de Venda", sellerHistory: "Minhas vendas", communication: "Comunicação",
    platformStudio: "Estúdio do Órbit", platformAgenda: "Agenda da plataforma", platformDevelopers: "Desenvolvedores", platformTransport: "Transporte coletivo · solicitações",
    myProfile: "Meu perfil", platformProfiles: "Preferências dos clientes",
    vouchers: "Vales", tables: "Mesas e comandas",
  },
  {
    search: "Search menu", placeholder: "E.g. product, inventory or payment", title: "Find a screen",
    all: "Available screens", none: "No screens found. Try another term.",
    workspace: "Workspace", guide: "How to use this screen", close: "Close",
    sellerSale: "Sales screen", sellerHistory: "My sales", communication: "Communication",
    platformStudio: "Orbit studio", platformAgenda: "Platform calendar", platformDevelopers: "Developers", platformTransport: "Public transportation · requests",
    myProfile: "My profile", platformProfiles: "Customer preferences",
    vouchers: "Vouchers", tables: "Tables and tabs",
  },
  {
    search: "メニューを検索", placeholder: "例 商品、在庫、支払い", title: "画面を探す",
    all: "利用可能な画面", none: "画面が見つかりません。別の語句を試してください。",
    workspace: "作業スペース", guide: "この画面の使い方", close: "閉じる",
    sellerSale: "販売画面", sellerHistory: "自分の売上", communication: "連絡",
    platformStudio: "オービットスタジオ", platformAgenda: "プラットフォームの予定", platformDevelopers: "開発者", platformTransport: "公共交通 · 申請",
    myProfile: "マイプロフィール", platformProfiles: "顧客の好み",
    vouchers: "立替", tables: "テーブルと伝票",
  },
];
const specialLabels = new Set(["sellerSale", "sellerHistory", "communication", "platformAgenda", "platformStudio", "platformDevelopers", "platformTransport", "vouchers", "tables", "myProfile", "platformProfiles"]);

export function workspacePageLabel(id, t, language) {
  return specialLabels.has(id) ? copy[language][id] : t("nav." + id, { defaultValue: id });
}

/** Busca apenas as telas autorizadas que o menu recebeu. */
export function WorkspaceNavigator({ pages, current, onNavigate, headerOnly = false, labelForPage }) {
  const { t, i18n } = useTranslation();
  const language = usabilityLanguage(i18n.resolvedLanguage || i18n.language);
  const c = copy[language];
  const entries = useMemo(() => pages.map(([id, Icon]) => ({
    id, Icon, label: labelForPage ? labelForPage(id) : workspacePageLabel(id, t, language),
  })), [pages, t, language, labelForPage]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const popover = useRef(null), input = useRef(null), trigger = useRef(null), results = useRef(null);
  const [position, setPosition] = useState(null);
  const found = useMemo(() => searchWorkspacePages(entries, query), [entries, query]);
  const currentLabel = labelForPage ? labelForPage(current) : workspacePageLabel(current, t, language);
  const home = entries.find(entry => ["overview", "platform", "sellerSale"].includes(entry.id));
  function close(restoreFocus = true) {
    setOpen(false); setQuery(""); setPosition(null);
    if (restoreFocus) trigger.current?.focus();
  }
  useEffect(() => {
    const shortcut = event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" &&
          !document.querySelector("dialog[open]")) {
        event.preventDefault();
        if (open) input.current?.focus();
        else setOpen(true);
      }
    };
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [open]);
  useLayoutEffect(() => {
    if (!open) return undefined;
    const update = () => {
      if (!trigger.current || !popover.current) return;
      const next = workspaceSearchPosition(trigger.current.getBoundingClientRect(),
        { width: window.innerWidth, height: window.innerHeight }, popover.current.scrollHeight);
      setPosition(previous => previous && Object.keys(next).every(key => previous[key] === next[key]) ? previous : next);
    };
    update();
    input.current?.focus();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    if (popover.current) observer?.observe(popover.current);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    const outside = event => {
      if (!popover.current?.contains(event.target) && !trigger.current?.contains(event.target)) close(false);
    };
    const escape = event => {
      if (event.key === "Escape") { event.preventDefault(); close(); }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  useLayoutEffect(() => {
    if (!open || !popover.current || !trigger.current) return;
    const next = workspaceSearchPosition(trigger.current.getBoundingClientRect(),
      { width: window.innerWidth, height: window.innerHeight }, popover.current.scrollHeight);
    setPosition(previous => previous && Object.keys(next).every(key => previous[key] === next[key]) ? previous : next);
  }, [open, found.length]);
  function select(id) {
    close(); onNavigate(id);
  }
  function focusFirst() { results.current?.querySelector("button")?.focus(); }
  function moveResult(event) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const buttons = [...(results.current?.querySelectorAll("button") || [])];
    if (!buttons.length) return;
    event.preventDefault();
    const index = buttons.indexOf(document.activeElement);
    const next = event.key === "ArrowDown" ? index + 1 : index - 1;
    if (next < 0) input.current?.focus();
    else buttons[Math.min(next, buttons.length - 1)]?.focus();
  }
  return <div className={headerOnly ? "shrink-0" : "mb-5 space-y-3"}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      {!headerOnly && <nav aria-label={c.workspace} className="flex min-w-0 items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300">
        {home && home.id !== current
          ? <button type="button" onClick={() => onNavigate(home.id)} aria-label={home.label}
              className="rounded underline decoration-slate-400 underline-offset-2">{c.workspace}</button>
          : <span>{c.workspace}</span>}
        <ChevronRight size={15} aria-hidden="true"/>
        <span aria-current="page" className="font-semibold text-ink">{currentLabel}</span>
      </nav>}
      <button ref={trigger} aria-label={c.search} title={c.search} type="button" onClick={() => open ? close() : setOpen(true)} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? "workspace-search-popover" : undefined}
        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 bg-surface px-3 text-sm font-semibold dark:border-slate-700">
        <Search size={17} aria-hidden="true"/>{!headerOnly && <>{c.search}<kbd className="hidden rounded border border-slate-400/40 px-1.5 text-xs sm:inline">Ctrl K</kbd></>}
      </button>
    </div>
    {open && createPortal(<div ref={popover} id="workspace-search-popover" role="dialog" aria-labelledby="workspace-search-title"
      className="workspace-search-popover rounded-2xl border border-slate-300 bg-surface p-4 text-ink shadow-2xl dark:border-slate-700"
      style={position ? { left: position.left, top: position.top, width: position.width, maxHeight: position.maxHeight, transformOrigin: position.origin } : { left: 0, top: 0, width: 1 }}
      onKeyDown={event => { if (event.target !== input.current) moveResult(event); }}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="workspace-search-title" className="text-lg font-bold">{c.title}</h2>
        <button type="button" onClick={() => close()} aria-label={c.close} className="rounded-lg p-2"><X size={20}/></button>
      </div>
      <label className="block">
        <span className="sr-only">{c.search}</span>
        <input ref={input} value={query} placeholder={c.placeholder} onChange={e => setQuery(e.target.value)}
          onKeyDown={e => {
            if (e.key === "ArrowDown") { e.preventDefault(); focusFirst(); }
            if (e.key === "Enter" && found.length === 1) { e.preventDefault(); select(found[0].id); }
          }}/>
      </label>
      <p className="mt-4 text-xs font-semibold text-slate-600 dark:text-slate-300" aria-live="polite">{c.all} · {found.length}</p>
      {found.length ? <ul ref={results} className="mt-2 space-y-1">
        {found.map(({ id, label, Icon }) => <li key={id}>
          <button type="button" onClick={() => select(id)} aria-current={id === current ? "page" : undefined}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-mist focus-visible:outline focus-visible:outline-2">
            {Icon && <Icon size={18} aria-hidden="true"/>}<span className="flex-1">{label}</span>
            <ChevronRight size={16} aria-hidden="true"/>
          </button>
        </li>)}
      </ul> : <p className="py-4 text-sm">{c.none}</p>}
    </div>, document.body)}
  </div>;
}
