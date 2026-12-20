import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronRight, CircleHelp, Search, X } from "lucide-react";
import { guideFor, searchWorkspacePages, usabilityLanguage } from "../domain/workspaceUsability.js";

const copy = [
  {
    search: "Buscar no menu", placeholder: "Ex.: produto, estoque ou pagamento", title: "Encontrar uma tela",
    all: "Telas disponíveis", none: "Nenhuma tela encontrada. Tente outro termo.",
    workspace: "Área de trabalho", guide: "Como usar esta tela", close: "Fechar",
    sellerSale: "Venda por grupo", sellerHistory: "Minhas vendas", communication: "Comunicação",
    platformAgenda: "Agenda da plataforma", platformDevelopers: "Desenvolvedores", platformTransport: "Transporte coletivo · solicitações",
    vouchers: "Vales", tables: "Mesas e comandas",
  },
  {
    search: "Search menu", placeholder: "E.g. product, inventory or payment", title: "Find a screen",
    all: "Available screens", none: "No screens found. Try another term.",
    workspace: "Workspace", guide: "How to use this screen", close: "Close",
    sellerSale: "Group sales", sellerHistory: "My sales", communication: "Communication",
    platformAgenda: "Platform calendar", platformDevelopers: "Developers", platformTransport: "Public transportation · requests",
    vouchers: "Vouchers", tables: "Tables and tabs",
  },
  {
    search: "メニューを検索", placeholder: "例 商品、在庫、支払い", title: "画面を探す",
    all: "利用可能な画面", none: "画面が見つかりません。別の語句を試してください。",
    workspace: "作業スペース", guide: "この画面の使い方", close: "閉じる",
    sellerSale: "グループ売上", sellerHistory: "自分の売上", communication: "連絡",
    platformAgenda: "プラットフォームの予定", platformDevelopers: "開発者", platformTransport: "公共交通 · 申請",
    vouchers: "立替", tables: "テーブルと伝票",
  },
];
const specialLabels = new Set(["sellerSale", "sellerHistory", "communication", "platformAgenda", "platformDevelopers", "platformTransport", "vouchers", "tables"]);

export function workspacePageLabel(id, t, language) {
  return specialLabels.has(id) ? copy[language][id] : t("nav." + id, { defaultValue: id });
}

/** Busca apenas as telas autorizadas que o menu recebeu. */
export function WorkspaceNavigator({ pages, current, onNavigate }) {
  const { t, i18n } = useTranslation();
  const language = usabilityLanguage(i18n.resolvedLanguage || i18n.language);
  const c = copy[language];
  const entries = useMemo(() => pages.map(([id, Icon]) => ({
    id, Icon, label: workspacePageLabel(id, t, language),
  })), [pages, t, language]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const dialog = useRef(null), input = useRef(null), trigger = useRef(null), results = useRef(null);
  const found = useMemo(() => searchWorkspacePages(entries, query), [entries, query]);
  const currentLabel = workspacePageLabel(current, t, language);
  const home = entries.find(entry => ["overview", "platform", "sellerSale"].includes(entry.id));
  useEffect(() => {
    const shortcut = event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" &&
          (!document.querySelector("dialog[open]") || dialog.current?.open)) {
        event.preventDefault(); setOpen(true);
      }
    };
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);
  useEffect(() => {
    const element = dialog.current;
    if (open && !element.open) { element.showModal(); input.current?.focus(); }
    if (!open && element.open) element.close();
  }, [open]);
  function close() {
    setOpen(false); setQuery("");
    trigger.current?.focus();
  }
  function select(id) {
    dialog.current?.close(); close(); onNavigate(id);
  }
  function focusFirst() { results.current?.querySelector("button")?.focus(); }
  return <div className="mb-5 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <nav aria-label={c.workspace} className="flex min-w-0 items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300">
        {home && home.id !== current
          ? <button type="button" onClick={() => onNavigate(home.id)} aria-label={home.label}
              className="rounded underline decoration-slate-400 underline-offset-2">{c.workspace}</button>
          : <span>{c.workspace}</span>}
        <ChevronRight size={15} aria-hidden="true"/>
        <span aria-current="page" className="font-semibold text-ink">{currentLabel}</span>
      </nav>
      <button ref={trigger} type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"
        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 bg-surface px-3 text-sm font-semibold dark:border-slate-700">
        <Search size={17} aria-hidden="true"/>{c.search}<kbd className="hidden rounded border border-slate-400/40 px-1.5 text-xs sm:inline">Ctrl K</kbd>
      </button>
    </div>
    <details key={current} className="rounded-xl border border-slate-300/70 bg-surface dark:border-slate-700">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold focus-visible:outline focus-visible:outline-2 [&::-webkit-details-marker]:hidden">
        <CircleHelp size={17} aria-hidden="true"/>{c.guide}<ChevronRight className="ml-auto transition-transform [[open]_&]:rotate-90" size={16} aria-hidden="true"/>
      </summary>
      <ol className="list-decimal space-y-1 border-t border-slate-300/70 py-3 pl-9 pr-4 text-sm dark:border-slate-700">
        {guideFor(current, language).map(tip => <li key={tip}>{tip}</li>)}
      </ol>
    </details>
    <dialog ref={dialog} onClose={close} aria-labelledby="workspace-search-title"
      className="m-auto max-h-[85vh] w-[min(94vw,34rem)] overflow-y-auto rounded-2xl border border-slate-300 bg-surface p-5 text-ink shadow-2xl backdrop:bg-black/50 dark:border-slate-700">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="workspace-search-title" className="text-lg font-bold">{c.title}</h2>
        <button type="button" onClick={() => dialog.current?.close()} aria-label={c.close} className="rounded-lg p-2"><X size={20}/></button>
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
    </dialog>
  </div>;
}
