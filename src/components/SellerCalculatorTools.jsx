import { useReducer } from "react";
import { Calculator } from "lucide-react";
import { SellerCalculator } from "./SellerCalculator";
import { SellerQuoteCalculator } from "./SellerQuoteCalculator";
import { calculatorSession, initialCalculatorSession } from "../domain/calculatorSession.js";

export function SellerCalculatorTools({ products, settings, onOpen }) {
  const [session, dispatch] = useReducer(calculatorSession, undefined, initialCalculatorSession);
  function show(mode) {
    onOpen?.();
    dispatch({ type: "open", mode });
  }
  const discard = () => dispatch({ type: "close", keep: false });
  const keep = () => dispatch({ type: "close", keep: true });
  const trigger = "grid size-10 shrink-0 place-items-center rounded-xl border border-slate-400/40 hover:bg-slate-500/10";
  return <>
    <button type="button" aria-label="Abrir calculadora" title="Calculadora" className={trigger} onClick={() => show()}><Calculator size={19}/></button>
    {session.mounted.basic && <SellerCalculator active={session.active === "basic"} onClose={discard}
      onKeep={keep} onSwitch={() => show("quote")}/>}
    {session.mounted.quote && <SellerQuoteCalculator active={session.active === "quote"} products={products} settings={settings}
      onClose={discard} onKeep={keep} onSwitch={() => show("basic")}/>}
  </>;
}
