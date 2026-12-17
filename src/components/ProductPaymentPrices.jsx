import { useState } from "react";
import { paymentChoices, validatePaymentPrices, discountPrice, unitFromPackage } from "../../functions/src/domain/paymentPrices.js";
import { Card, Field } from "./ui";

const numberText = cents => (cents / 100).toFixed(2);
export function ProductPaymentPrices({ initial = [], settings, basePrice, packSize, onUnitPriceChange }) {
  const methods = paymentChoices([{ paymentPrices:initial }], settings);
  const [rows, setRows] = useState(() => Object.fromEntries((initial || []).map(row => [row.id, {
    mode:row.discount?.type || "price",
    value:numberText(row.discount?.value ?? row.price),
    label:row.label,
  }])));
  const base = basePrice === "" || basePrice == null ? null : Math.round(Number(basePrice) * 100);
  const factor = Number(packSize);
  const [packageDraft, setPackageDraft] = useState(null);
  const [packageError, setPackageError] = useState("");
  const update = (id, changes) => setRows(old => ({ ...old, [id]:{ ...(old[id] || { mode:"amount", value:"" }), ...changes } }));
  const encoded = [];
  let error = "";
  for (const [id, entry] of Object.entries(rows)) {
    if (entry.value === "") continue;
    const value = Math.round(Number(entry.value) * 100);
    const label = methods.find(method => method.id === id)?.label || entry.label;
    try {
      if (!Number.isFinite(Number(entry.value)) || value < 0) throw Error("Informe valores válidos.");
      const discount = entry.mode === "price" ? null : { type:entry.mode, value };
      const price = discount ? discountPrice(base, discount) : value;
      encoded.push({ id, label, price, ...(discount ? { discount } : {}) });
    } catch { error = "Confira o desconto. Ele deve respeitar o preço padrão e o limite de 100%."; }
  }
  try { validatePaymentPrices(encoded, base); } catch { error = "Confira os valores de pagamento."; }
  function changePackage(value) {
    setPackageDraft(value);
    if (value === "") { setPackageError(""); return; }
    try {
      const cents = Math.round(Number(value) * 100);
      const unit = unitFromPackage(cents, factor);
      setPackageError(unit * factor !== cents ? "O total foi arredondado para centavos por unidade." : "");
      onUnitPriceChange(numberText(unit));
    } catch { setPackageError("Informe um valor e uma quantidade de embalagem válidos."); }
  }
  return <div className="space-y-3 sm:col-span-2 lg:col-span-3">
    <input type="hidden" name="paymentPrices" value={JSON.stringify(error ? null : encoded)} />
    <Card title="Preços e descontos por pagamento" collapsible defaultOpen description="As formas da empresa já aparecem abaixo. Deixe o desconto vazio para usar o preço padrão.">
      <Field label="Preço da embalagem fechada">
        <input type="number" min="0" step="0.01" value={packageDraft ?? (base != null && Number.isSafeInteger(base) && factor > 0 ? numberText(base * factor) : "")}
          onChange={e => changePackage(e.target.value)} onBlur={() => setPackageDraft(null)} />
      </Field>
      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">Embalagem com {factor > 0 ? factor : "—"} unidades. {packageError}</p>
      <div className="mt-4 space-y-2">
        {methods.map(method => {
          const row = rows[method.id] || { mode:"amount", value:"" };
          const price = encoded.find(item => item.id === method.id)?.price ?? base;
          return <section key={method.id} className="grid items-end gap-2 rounded-xl border border-slate-300 p-3 sm:grid-cols-[minmax(5rem,1fr)_minmax(6rem,1fr)_minmax(6rem,1fr)_minmax(5rem,1fr)] dark:border-slate-700">
            <p className="self-center font-semibold">{method.label}</p>
            <Field label="Tipo de ajuste"><select value={row.mode} onChange={e => update(method.id, { mode:e.target.value, value:"" })}>
              <option value="amount">Desconto em R$</option>
              <option value="percent">Desconto em %</option>
              <option value="price">Preço final em R$</option>
            </select></Field>
            <Field label={row.mode === "price" ? "Preço final" : "Desconto"} type="number" min="0" max={row.mode === "percent" ? "100" : undefined}
              step="0.01" value={row.value} placeholder="Sem ajuste" onChange={e => update(method.id, { value:e.target.value })} />
            <p className="self-center text-sm">Por unidade <b>{price != null && Number.isSafeInteger(price) ? "R$ " + numberText(price).replace(".", ",") : "—"}</b>
              {price != null && factor > 0 && <span className="block text-xs">Embalagem R$ {numberText(price * factor).replace(".", ",")}</span>}</p>
          </section>;
        })}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    </Card>
  </div>;
}
