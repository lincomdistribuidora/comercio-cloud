import { useEffect, useRef, useState } from "react";
import { Delete, ReceiptText, X } from "lucide-react";
import { calculatorInput, initialCalculator } from "../domain/calculator.js";

const keys = [
  ["clear", "AC"], ["sign", "±"], ["backspace", <Delete key="delete" size={19} />], ["/", "÷"],
  ["7", "7"], ["8", "8"], ["9", "9"], ["*", "×"],
  ["4", "4"], ["5", "5"], ["6", "6"], ["-", "−"],
  ["1", "1"], ["2", "2"], ["3", "3"], ["+", "+"],
  ["0", "0"], [".", ","], ["=", "="]
];
const labels = { clear: "Limpar", sign: "Trocar sinal", backspace: "Apagar último dígito", "/": "Dividir", "*": "Multiplicar", "-": "Subtrair", "+": "Somar", ".": "Decimal", "=": "Igual" };

export function SellerCalculator({ active = true, onClose, onSwitch }) {
  const dialog = useRef(null);
  const [state, setState] = useState(initialCalculator);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!active) return undefined;
    const element = dialog.current;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, [active]);

  function requestClose() {
    if (confirming) setConfirming(false);
    else if (state.touched) setConfirming(true);
    else onClose();
  }
  function press(key) { setState(previous => calculatorInput(previous, key)); }
  function handleKey(event) {
    if (event.key === "Escape") { event.preventDefault(); requestClose(); return; }
    if (event.target?.tagName === "BUTTON" && (event.key === "Enter" || event.key === " ")) return;
    if (confirming || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = ({ Enter: "=", Backspace: "backspace", Delete: "clear", ",": ".", x: "*", X: "*" })[event.key] || event.key;
    if (/^[0-9.+*/=-]$/.test(key) || ["backspace", "clear"].includes(key)) {
      event.preventDefault();
      press(key);
    }
  }

  return <dialog ref={dialog} aria-labelledby="seller-calculator-title"
    onCancel={event => { event.preventDefault(); requestClose(); }}
    onClick={event => { if (event.target === event.currentTarget) requestClose(); }}
    onKeyDown={handleKey}
    className="m-auto w-[min(22rem,calc(100vw-2rem))] max-w-none overflow-visible rounded-2xl border border-slate-400/40 bg-surface p-0 text-slate-900 shadow-2xl backdrop:bg-black/55 dark:text-slate-100">
    <div className="p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="seller-calculator-title" className="text-lg font-semibold">Calculadora</h2>
        <button type="button" onClick={requestClose} aria-label="Fechar calculadora"
          className="grid size-9 place-items-center rounded-lg border border-red-500/40 bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:text-red-300"><X size={19}/></button>
      </div>
      {onSwitch && !confirming && <button type="button" onClick={onSwitch} className="mb-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-400/40 text-sm font-semibold"><ReceiptText size={17}/> Simular venda</button>}
      {confirming ? <div role="alert" className="space-y-4">
        <p>Deseja fechar a calculadora e descartar os valores digitados?</p>
        <div className="flex justify-end gap-2">
          <button autoFocus type="button" onClick={() => setConfirming(false)} className="rounded-lg border border-slate-400/40 px-3 py-2">Continuar</button>
          <button type="button" onClick={onClose} className="rounded-lg bg-red-600 px-3 py-2 text-white">Descartar e fechar</button>
        </div>
      </div> : <>
        <output aria-live="polite" className="mb-3 block overflow-x-auto rounded-xl border border-slate-400/30 bg-slate-500/10 p-3 text-right text-2xl font-semibold tabular-nums">
          {state.display.replace(".", ",")}
        </output>
        <div className="grid grid-cols-4 gap-2">
          {keys.map(([key, label]) => <button type="button" key={key} aria-label={labels[key] || key}
            onClick={() => press(key)}
            className={`grid min-h-11 place-items-center rounded-xl border border-slate-400/30 text-lg font-semibold hover:bg-slate-500/20 ${["+", "-", "*", "/", "="].includes(key) ? "bg-teal-600 text-white" : "bg-slate-500/10"}`}>{label}</button>)}
        </div>
      </>}
    </div>
  </dialog>;
}
