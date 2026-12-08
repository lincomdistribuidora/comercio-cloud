import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CircleHelp, X } from "lucide-react";
import { OrbiAvatar } from "./OrbiAvatar";
import { helpCandidates } from "../domain/helpTour.js";

/** Guia de leitura: nunca navega, aciona botões de negócio ou grava dados. */
export function HelpTour({ page, disabled, onStart }) {
  const [steps, setSteps] = useState([]),
    [index, setIndex] = useState(0),
    [rect, setRect] = useState(null);
  const dialog = useRef(null),
    trigger = useRef(null);
  const active = steps.length > 0;
  const close = useCallback(() => {
    setSteps([]);
    setRect(null);
    trigger.current?.focus();
  }, []);
  useEffect(() => {
    if (!active) return;
    const container = document.querySelector("[data-help-app]");
    const previouslyInert = container?.inert;
    if (container) container.inert = true;
    const previous = document.activeElement;
    dialog.current?.focus();
    const keydown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
      if (e.key === "Tab") {
        const buttons = [
          ...dialog.current.querySelectorAll("button:not(:disabled)"),
        ];
        const first = buttons[0],
          last = buttons.at(-1);
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === dialog.current)
        ) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", keydown);
    return () => {
      if (container) container.inert = previouslyInert;
      document.removeEventListener("keydown", keydown);
      previous?.focus();
    };
  }, [active, close]);
  useEffect(() => {
    if (!active) return;
    const target = steps[index]?.element;
    if (!target?.isConnected) {
      const frame = window.requestAnimationFrame(close);
      return () => window.cancelAnimationFrame(frame);
    }
    target.scrollIntoView({
      block: "center",
      inline: "nearest",
      behavior: "instant",
    });
    const update = () => {
      const r = target.getBoundingClientRect();
      setRect({
        left: Math.max(5, r.left - 5),
        top: Math.max(5, r.top - 5),
        width: Math.min(innerWidth - 10, r.width + 10),
        height: Math.min(innerHeight - 10, r.height + 10),
      });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [active, steps, index, close]);
  function start() {
    const items = helpCandidates(page)
      .filter(
        (step) =>
          innerWidth >= 1024 || step.selector !== "[data-help-workspace]",
      )
      .flatMap((step) => {
        const element = [...document.querySelectorAll(step.selector)].find(
          (el) =>
            el.getClientRects().length &&
            getComputedStyle(el).visibility !== "hidden",
        );
        return element ? [{ ...step, element }] : [];
      });
    if (items.length) {
      onStart?.();
      setIndex(0);
      setSteps(items);
    }
  }
  const step = steps[index];
  return (
    <>
      <button
        ref={trigger}
        data-help-tour-trigger
        type="button"
        disabled={disabled}
        onClick={start}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-brand hover:bg-mist disabled:opacity-50"
      >
        <CircleHelp size={19} />
        <span>Ajuda passo a passo</span>
      </button>
      {active &&
        createPortal(
          <div className="fixed inset-0 z-[100]" data-help-overlay="true">
            <div
              className={`absolute inset-0 ${rect ? "" : "bg-slate-950/70"}`}
              aria-hidden="true"
            />
            {rect && (
              <div
                aria-hidden="true"
                className="pointer-events-none fixed rounded-xl border-2 border-emerald-300"
                style={{
                  ...rect,
                  boxShadow: "0 0 0 9999px rgba(2, 6, 23, 0.65)",
                }}
              />
            )}
            <section
              style={
                rect && innerWidth >= 640 && rect.top > innerHeight / 2
                  ? { top: 24, bottom: "auto" }
                  : undefined
              }
              ref={dialog}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby="orbi-title"
              aria-describedby="orbi-description"
              className="fixed bottom-4 left-4 right-4 mx-auto max-h-[85dvh] max-w-md overflow-auto rounded-2xl border border-emerald-400 bg-white p-5 text-slate-900 shadow-2xl dark:bg-slate-900 dark:text-slate-100 sm:left-auto sm:right-6 sm:bottom-6 outline-none"
            >
              <button
                type="button"
                aria-label="Fechar guia"
                onClick={close}
                className="absolute right-3 top-3 rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={20} />
              </button>
              <div className="flex items-center gap-3 pr-8">
                <div className="shrink-0">
                  <OrbiAvatar />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">
                    Orbi · seu guia
                  </p>
                  <h2 id="orbi-title" className="mt-1 text-lg font-semibold">
                    {step.title}
                  </h2>
                </div>
              </div>
              <p
                id="orbi-description"
                className="mt-3 text-sm leading-relaxed"
                aria-live="polite"
              >
                {step.text}
              </p>
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                Somente orientação. Nenhum dado será alterado.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm" aria-live="polite">
                  {index + 1} de {steps.length}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => setIndex((i) => i - 1)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-40 dark:border-slate-600"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      index === steps.length - 1
                        ? close()
                        : setIndex((i) => i + 1)
                    }
                    className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white"
                  >
                    {index === steps.length - 1 ? "Concluir" : "Próximo"}
                  </button>
                </div>
              </div>
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}
