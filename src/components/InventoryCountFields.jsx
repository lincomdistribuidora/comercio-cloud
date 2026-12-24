import { inventoryStockTone } from "../domain/productCompletion.js";
import { useState } from "react";
import { Field } from "./ui";
import { ProductField } from "./ProductField";

export function InventoryCountFields({ initialStock = 0, opening = false, productIcons = false, minStock }) {
  const CountField = productIcons ? ProductField : Field;
  const [count, setCount] = useState(String(Math.max(0, initialStock)));
  const [reason, setReason] = useState(opening ? "Início do inventário para o sistema - Órbita" : "Conferência de estoque em " + new Date().toLocaleDateString("pt-BR"));
  const tone = inventoryStockTone(count, minStock);
  const countStyle = productIcons ? { completion:count.trim() ? "" : "required", stockTone:tone } : {};
  const reasonStyle = productIcons ? { completion:reason.trim() ? "" : "required" } : {};
  return <div className="grid gap-3 sm:grid-cols-2">
    <CountField {...countStyle} label="Quantidade contada em unidades-base" type="number" name="inventoryCount" min="0" max="1000000000000" step="1" required value={count} onChange={e => setCount(e.target.value)} />
    <CountField {...reasonStyle} label="Motivo da contagem" name="inventoryReason" maxLength={200} required value={reason} onChange={e => setReason(e.target.value)} />
    <p className="text-xs sm:col-span-2">Saldo atual: {initialStock}. {productIcons && tone && <strong data-stock-tone={tone}>{tone === "empty" ? "Estoque zerado ou negativo." : tone === "low" ? "Estoque no mínimo ou abaixo." : "Estoque acima do mínimo."} </strong>} A contagem substitui o saldo após confirmação e registra o responsável e a data.</p>
  </div>;
}

