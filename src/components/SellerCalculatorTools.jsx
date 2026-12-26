import { useState } from "react";
import { Calculator, ReceiptText } from "lucide-react";
import { SellerCalculator } from "./SellerCalculator";
import { SellerQuoteCalculator } from "./SellerQuoteCalculator";

export function SellerCalculatorTools({ products, settings, onOpen }) {
  const [mode, setMode] = useState(null);
  const [opened, setOpened] = useState({ basic: false, quote: false });
  function show(next) {
    onOpen?.();
    setOpened(previous => ({ ...previous, [next]: true }));
    setMode(next);
  }
  function close(current) {
    setMode(null);
    setOpened(previous => ({ ...previous, [current]: false }));
  }
  const trigger = "grid size-10 shrink-0 place-items-center rounded-xl border border-slate-400/40 hover:bg-slate-500/10";
  return <>
    <button type="button" aria-label="Abrir calculadora" title="Calculadora comum" className={trigger} onClick={() => show("basic")}><Calculator size={19}/></button>
    <button type="button" aria-label="Abrir calculadora de simulação de venda" title="Simular venda" className={trigger} onClick={() => show("quote")}><ReceiptText size={19}/></button>
    {opened.basic && <SellerCalculator active={mode === "basic"} onClose={() => close("basic")} onSwitch={() => show("quote")}/>}
    {opened.quote && <SellerQuoteCalculator active={mode === "quote"} products={products} settings={settings}
      onClose={() => close("quote")} onSwitch={() => show("basic")}/>}
  </>;
}
