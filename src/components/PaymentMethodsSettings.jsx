import { Plus, Trash2 } from "lucide-react";
import { STANDARD_PAYMENT_METHODS, validatePaymentMethods } from "../../functions/src/domain/paymentPrices.js";
import { Button, Field, Card } from "./ui";

export function PaymentMethodsSettings({ value, onChange }) {
  const update = (id, changes) => onChange(value.map(row => row.id === id ? { ...row, ...changes } : row));
  let valid = true;
  try { validatePaymentMethods(value); } catch { valid = false; }
  return <Card title="Formas de pagamento da empresa" collapsible>
    <p className="mb-3 text-sm">Defina quais formas a empresa aceita. Elas ficam disponíveis nos produtos e nas vendas.</p>
    <div className="space-y-2">{value.map(row => <div key={row.id} className="flex flex-wrap items-end gap-3">
      <div className="min-w-36 flex-1"><Field label="Nome" value={row.label} maxLength={60} onChange={e => update(row.id, { label:e.target.value })} /></div>
      <label className="flex items-center gap-2 pb-3 text-sm"><input className="w-auto" type="checkbox" checked={row.active} onChange={e => update(row.id, { active:e.target.checked })} /> Ativa</label>
      {!STANDARD_PAYMENT_METHODS.some(item => item.id === row.id) && <Button type="button" secondary onClick={() => onChange(value.filter(item => item.id !== row.id))} aria-label="Remover forma"><Trash2 size={16} /></Button>}
    </div>)}</div>
    {!valid && <p role="alert" className="mt-2 text-sm text-red-600">Informe os nomes e mantenha pelo menos uma forma ativa.</p>}
    <Button type="button" secondary className="mt-3" disabled={value.length >= 24} onClick={() => onChange([...value, { id:"custom-" + crypto.randomUUID(), label:"", active:true }])}><Plus size={16} className="inline" /> Adicionar forma</Button>
  </Card>;
}
export function initialPaymentMethods(settings) {
  return Array.isArray(settings?.paymentMethods) && settings.paymentMethods.length ? settings.paymentMethods : STANDARD_PAYMENT_METHODS.map(row => ({ ...row, active:true }));
}
