import { useLayoutEffect, useRef, useState, useEffect } from "react";
import { Maximize2, Minimize2, RotateCcw, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import "./VoicePanel.css";

const preferenceKey = "orbita:voice-panel-size";
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
function readSize() {
  try {
    const value = JSON.parse(localStorage.getItem(preferenceKey));
    return value && Number.isFinite(value.width) && Number.isFinite(value.height) ? value : null;
  } catch { return null; }
}

/** Janela ajustável compartilhada pelo Órbit de produtos e vendas. */
export function VoicePanel({ open = true, label = "Órbit por voz", children, minimized = false, onMinimize, onOutside }) {
  const { t } = useTranslation();
  const panel = useRef(null);
  const drag = useRef(null);
  const [size, setSize] = useState(readSize);
  const [bounds, setBounds] = useState({ width: 320, height: 400, top: 80 });
  useLayoutEffect(() => {
    if (!open) return undefined;
    const header = document.querySelector("[data-help-header]");
    const update = () => {
      const top = Math.max(8, Math.min(window.innerHeight - 100, (header?.getBoundingClientRect().bottom || 68) + 8));
      setBounds({ width: Math.max(1, window.innerWidth - 24), height: Math.max(1, window.innerHeight - top - 12), top });
    };
    update();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    if (header) observer?.observe(header);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, { passive: true });
    return () => { observer?.disconnect(); window.removeEventListener("resize", update); window.removeEventListener("scroll", update); };
  }, [open]);
  useEffect(() => {
    try {
      if (size) localStorage.setItem(preferenceKey, JSON.stringify(size));
      else localStorage.removeItem(preferenceKey);
    } catch { /* O ajuste continua disponível nesta sessão. */ }
  }, [size]);
  useEffect(() => {
    const syncSize = event => {
      if (event.type === "storage" && event.key !== preferenceKey) return;
      setSize(event.type === "storage" ? readSize() : event.detail);
    };
    window.addEventListener("orbita:voice-panel-size", syncSize);
    window.addEventListener("storage", syncSize);
    return () => {
      window.removeEventListener("orbita:voice-panel-size", syncSize);
      window.removeEventListener("storage", syncSize);
    };
  }, []);
  function changeSize(next) {
    setSize(next);
    window.dispatchEvent(new CustomEvent("orbita:voice-panel-size", { detail: next }));
  }
  useEffect(() => {
    if (!open || minimized || !(onOutside || onMinimize)) return undefined;
    const outside = event => {
      const target = event.target;
      if (!(target instanceof Element) || panel.current?.contains(target) || target.closest("[data-voice-trigger], [data-voice-panel]")) return;
      (onOutside || onMinimize)();
    };
    document.addEventListener("click", outside, true);
    return () => document.removeEventListener("click", outside, true);
  }, [open, minimized, onMinimize, onOutside]);
  const minWidth = Math.min(280, bounds.width);
  const minHeight = Math.min(180, bounds.height);
  const width = clamp(size?.width ?? 512, minWidth, bounds.width);
  const height = size ? clamp(size.height, minHeight, bounds.height) : undefined;
  const displayedHeight = height ?? clamp(480, minHeight, bounds.height);
  function resize(nextWidth, nextHeight) {
    changeSize({ width: clamp(nextWidth, minWidth, bounds.width), height: clamp(nextHeight, minHeight, bounds.height) });
  }
  function startDrag(event) {
    if (event.button !== 0 || !panel.current) return;
    const rect = panel.current.getBoundingClientRect();
    drag.current = { x: event.clientX, y: event.clientY, width: rect.width, height: rect.height };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function moveDrag(event) {
    const start = drag.current;
    if (start) resize(start.width + start.x - event.clientX, start.height + event.clientY - start.y);
  }
  function endDrag() { drag.current = null; }
  function resizeByKey(event) {
    const directions = { ArrowLeft: [24, 0], ArrowRight: [-24, 0], ArrowDown: [0, 24], ArrowUp: [0, -24] };
    const delta = directions[event.key];
    if (!delta) return;
    event.preventDefault();
    const rect = panel.current?.getBoundingClientRect();
    if (rect) resize(rect.width + delta[0], rect.height + delta[1]);
  }
  return <section ref={panel} hidden={!open || minimized} role="dialog" aria-label={label} data-voice-panel
    className={"orbit-voice-panel fixed right-3 z-[60] overflow-hidden rounded-2xl border border-cyan-500/40 bg-surface shadow-xl " + (open && !minimized ? "flex flex-col" : "hidden")}
    style={{ top: bounds.top, width, height, maxHeight: bounds.height }}>
    <div className="orbit-voice-scroll min-h-0 flex-1 overflow-y-auto p-4">
      <div className="orbit-voice-content space-y-3">{children}</div>
    </div>
    <div className="flex shrink-0 items-end gap-2 border-t border-slate-300 px-3 py-2 dark:border-slate-700">
      <button type="button" aria-label={t("voiceWindowUX.resize")} title={t("voiceWindowUX.resize")}
        className="touch-none cursor-nesw-resize rounded p-1 text-cyan-700 focus-visible:outline dark:text-cyan-300"
        onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}
        onLostPointerCapture={endDrag} onKeyDown={resizeByKey}><Maximize2 size={17} aria-hidden="true" /></button>
      <details className="min-w-0 flex-1 text-xs">
        <summary className="cursor-pointer py-1 font-semibold">{t("voiceWindowUX.resize")}</summary>
        <div className="space-y-2 py-2">
          <label className="block">{t("voiceWindowUX.width")} · {Math.round(width)} px
            <input type="range" min={minWidth} max={bounds.width} value={width}
              onChange={event => resize(Number(event.target.value), height ?? panel.current?.getBoundingClientRect().height ?? minHeight)} />
          </label>
          <label className="block">{t("voiceWindowUX.height")} · {Math.round(displayedHeight)} px
            <input type="range" min={minHeight} max={bounds.height} value={displayedHeight}
              onChange={event => resize(width, Number(event.target.value))} />
          </label>
        </div>
      </details>
      {onMinimize && <button type="button" className="rounded p-1 text-xs" onClick={onMinimize} title="Recolher painel completo" aria-label="Recolher painel completo"><Minimize2 size={17}/></button>}
      <button type="button" className="rounded p-1 text-xs" onClick={() => changeSize(null)} title={t("voiceWindowUX.reset")} aria-label={t("voiceWindowUX.reset")}><RotateCcw size={16} /></button>
    </div>
  </section>;
}

export function VoicePanelClose({ onClose, confirmListening = false, confirmPending = false }) {
  const { t } = useTranslation();
  return <button type="button" aria-label={t("close")} title={t("close")}
    className="grid size-10 shrink-0 place-items-center rounded-lg border border-red-300 bg-red-50 text-red-700 hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-600 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
    onClick={() => {
      if ((confirmListening || confirmPending) && !globalThis.confirm(confirmListening && confirmPending ? "O microfone está ativo e há sugestões pendentes. Deseja fechar o painel e encerrar a escuta?" : confirmListening ? "O Órbit está usando o microfone. Fechar o painel também encerrará a escuta. Deseja fechar?" : "Há sugestões pendentes. Deseja fechar o painel?")) return;
      globalThis.dispatchEvent?.(new CustomEvent("orbita:stop-voice"));
      onClose();
    }}><X size={19} aria-hidden="true" /></button>;
}
