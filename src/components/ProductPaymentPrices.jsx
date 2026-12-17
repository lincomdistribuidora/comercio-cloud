import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { STANDARD_PAYMENT_METHODS, validatePaymentPrices, customPaymentId } from "../../functions/src/domain/paymentPrices.js";
import { Card, Field, Button } from "./ui";

export function ProductPaymentPrices({ initial = [] }) {
  const [rows, setRows] = useState(() => {
    const saved = Array.isArray(initial) ? initial : [];
    return [...STANDARD_PAYMENT_METHODS.map(method => ({ ...method, value:saved.find(row => row.id === method.id)?.price != null ? String(saved.find(row => row.id === method.id).price / 100) : "" })),
      ...saved.filter(row => row.id.startsWith("custom-")).map(row => ({ ...row, value:String(row.price / 100) }))];
  });
  const encoded = rows.filter(row => row.value !== "").map(row => ({ id:row.id.startsWith("custom-") ? customPaymentId(row.label) : row.id, label:row.label, price:Math.round(Number(row.value) * 100) }));
  let valid = true;
  try { validatePaymentPrices(encoded); } catch { valid = false; }
  return <Card title="Preços por forma de pagamento" collapsible description="Deixe em branco para usar o preço de venda padrão.">
    <input type="hidden" name="paymentPrices" value={JSON.stringify(valid ? encoded : null)} />
    <div className="grid gap-3 sm:grid-cols-2">
      {rows.map(row => <div key={row.id} className="space-y-2 rounded-xl border border-slate-300 p-3 dark:border-slate-700">
        {row.id.startsWith("custom-") ? <Field label="Nome da forma de pagamento" value={row.label} maxLength={60} onChange={e => setRows(old => old.map(r => r.id === row.id ? { ...r, label:e.target.value } : r))} /> : <p className="font-semibold">{row.label}</p>}
        <Field label="Preço por unidade" type="number" min="0" max="1000000000" step="0.01" value={row.value} placeholder="Preço padrão" onChange={e => setRows(old => old.map(r => r.id === row.id ? { ...r, value:e.target.value } : r))} />
        {row.id.startsWith("custom-") && <Button type="button" secondary onClick={() => setRows(old => old.filter(r => r.id !== row.id))}><Trash2 size={15} className="inline" /> Remover</Button>}
      </div>)}
    </div>
    <Button type="button" secondary className="mt-3" disabled={rows.length >= 24} onClick={() => setRows(old => [...old, { id:"custom-" + crypto.randomUUID(), label:"", value:"" }])}><Plus size={15} className="inline" /> Adicionar forma</Button>
  </Card>;
}
