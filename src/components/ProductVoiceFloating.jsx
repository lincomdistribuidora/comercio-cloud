import { useLayoutEffect, useRef, useState, useEffect } from "react";
import { Bot, Grip, Square } from "lucide-react";
import { productVoicePosition } from "../domain/productVoiceWindow.js";
import "./VoicePanel.css";

function visibleViewport() {
  const viewport = window.visualViewport;
  return { left: viewport?.offsetLeft ?? 0, top: viewport?.offsetTop ?? 0,
    width: viewport?.width ?? window.innerWidth, height: viewport?.height ?? window.innerHeight };
}

/** Same floating position for both operations and all compact/minimized transitions. */
export function ProductVoiceFloating({ view, onMinimize, onRestore, listening, pending, onStop, children, labels = {} }) {
  const panel = useRef(null);
  const drag = useRef(null);
  const [position, setPosition] = useState(null);
  const [viewport, setViewport] = useState(visibleViewport);
  const [card, setCard] = useState({ width: 0, height: 0 });
  const visible = view === "compact" || view === "minimized";
  const minimized = view === "minimized";
  useLayoutEffect(() => {
    if (!visible) return undefined;
    const measure = () => {
      const next = visibleViewport();
      setViewport(previous => Object.keys(next).every(key => previous[key] === next[key]) ? previous : next);
      const rect = panel.current?.getBoundingClientRect();
      if (rect) setCard(previous => previous.width === rect.width && previous.height === rect.height ? previous : {width:rect.width,height:rect.height});
    };
    measure();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (panel.current) observer?.observe(panel.current);
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("scroll", measure);
    return () => {
      observer?.disconnect(); window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("scroll", measure);
    };
  }, [visible, minimized]);
  useEffect(() => {
    if (view !== "compact") return undefined;
    const outside = event => {
      const target = event.target;
      if (!(target instanceof Element) || target.closest("[data-voice-panel], [data-voice-trigger]")) return;
      onMinimize();
    };
    document.addEventListener("click", outside, true);
    return () => document.removeEventListener("click", outside, true);
  }, [view, onMinimize]);
  const actual = productVoicePosition(position, viewport, card);
  function startDrag(event) {
    if (event.button !== 0) return;
    drag.current = { x: event.clientX, y: event.clientY, position: actual };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function moveDrag(event) {
    if (!drag.current) return;
    const start = drag.current;
    setPosition(productVoicePosition({x:start.position.x + event.clientX - start.x, y:start.position.y + event.clientY - start.y}, viewport, card));
  }
  function endDrag() { drag.current = null; }
  function moveByKey(event) {
    const delta = {ArrowUp:[0,-24],ArrowDown:[0,24],ArrowLeft:[-24,0],ArrowRight:[24,0]}[event.key];
    if (!delta) return;
    event.preventDefault();
    setPosition(productVoicePosition({x:actual.x+delta[0],y:actual.y+delta[1]},viewport,card));
  }
  if (!visible) return null;
  const attention = listening || pending > 0;
  return <section ref={panel} data-voice-panel data-product-voice-view={view} role="region"
    aria-label={minimized ? (labels.minimized || "Órbit por voz recolhido") : (labels.compact || "Órbit por voz compacto")}
    className={"orbit-product-voice-floating fixed z-[60] overflow-hidden rounded-2xl border bg-surface shadow-xl " +
      (attention && minimized ? "border-amber-500 ring-1 ring-amber-500/50" : "border-cyan-500/50")}
    style={{left:actual.x,top:actual.y,width:Math.max(1,Math.min(minimized?260:368,viewport.width-16)),maxHeight:Math.max(1,viewport.height-16)}}>
    <div className="flex items-center gap-2 border-b border-slate-400/25 px-2 py-1">
      <button type="button" className="touch-none grid size-10 shrink-0 cursor-grab place-items-center rounded-lg border border-slate-400/40 active:cursor-grabbing"
        aria-label={labels.move || "Mover card do Órbit"} title={labels.moveHint || "Arraste para mover ou use as setas do teclado"} onPointerDown={startDrag} onPointerMove={moveDrag}
        onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag} onKeyDown={moveByKey} onDoubleClick={()=>setPosition(null)}>
        <Grip size={19} aria-hidden="true"/>
      </button>
      {minimized ? <>
        <button type="button" onClick={onRestore} className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left" aria-label={labels.restore || "Reabrir Órbit"}>
          <Bot size={23} className="shrink-0 text-cyan-600 dark:text-cyan-300"/>
          <span className="min-w-0"><b className="block text-sm">{labels.opened || "Órbit aberto"}</b>
            <span role="status" className={"block break-words text-xs " + (attention?"font-semibold text-amber-700 dark:text-amber-300":"text-slate-500")}>
              {listening ? (labels.listening || "Microfone ativo") : (labels.stopped || "Microfone parado")}{pending > 0 ? " · "+(labels.pending || (pending+" "+(pending===1?"sugestão pendente":"sugestões pendentes"))) : ""}
            </span></span>
        </button>
        {listening && <button type="button" aria-label={labels.stop || "Parar microfone"} onClick={onStop} className="grid size-10 shrink-0 place-items-center rounded-lg bg-red-700 text-white"><Square size={18}/></button>}
      </> : <><span className="min-w-0 flex-1 text-xs font-semibold">{labels.move || "Arraste para mover"}</span>
        <button type="button" onClick={onMinimize} aria-label={labels.minimize || "Minimizar Órbit"} className="grid size-10 shrink-0 place-items-center rounded-lg border border-slate-400/40" title={labels.minimize || "Minimizar Órbit"}>−</button></>}
    </div>
    {!minimized && <div className="orbit-product-voice-body overflow-y-auto p-2" style={{maxHeight:Math.max(1,Math.min(440,viewport.height*.57,viewport.height-68))}}>{children}</div>}
  </section>;
}
