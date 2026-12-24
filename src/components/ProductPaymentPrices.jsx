import { useState } from "react";
import { paymentChoices, validatePaymentPrices, unitFromPackage, productDiscountEnabled, adjustmentValue, adjustmentPrice, convertAdjustment } from "../../functions/src/domain/paymentPrices.js";
import { Card } from "./ui";
import { ProductField as Field, productFieldSymbols } from "./ProductField";

const numberText = cents => (cents / 100).toFixed(2);
export function ProductPaymentPrices({ initial = [], product, canManage, settings, basePrice, packSize, onUnitPriceChange, children }) {
  const methods = paymentChoices([{ paymentPrices:initial }], settings);
  const [enabled, setEnabled] = useState(() => productDiscountEnabled(product));
  const [rows, setRows] = useState(() => Object.fromEntries((initial || []).map(row => [row.id, {
    mode:row.discount?.type || "price", value:numberText(row.discount?.value ?? row.price), label:row.label,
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
    
    const label = methods.find(method => method.id === id)?.label || entry.label;
    try {
      const value = adjustmentValue(entry.value);
      const discount = entry.mode === "price" ? null : { type:entry.mode, value };
      const price = adjustmentPrice(base, entry.mode, value);
      encoded.push({ id, label, price, ...(discount ? { discount } : {}) });
    } catch { error = "Confira o preço original e o ajuste. O percentual deve estar entre 0 e 100 e o preço final não pode superar o original."; }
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
    } catch { setPackageError("Informe uma quantidade e um valor válidos."); }
  }
  return <div className="space-y-3 sm:col-span-2 lg:col-span-3">
    <input type="hidden" name="paymentPrices" value={JSON.stringify(error ? null : encoded)} />
    {canManage && <input type="hidden" name="discountEnabled" value={String(enabled)} />}
    <Card title="Preço original da empresa" collapsible defaultOpen description="Preço padrão de venda do produto.">
      <div className="grid gap-3 sm:grid-cols-2">
        {children}
        <Field label="Preço da embalagem fechada" icon={productFieldSymbols.Box}>
          <input type="number" min="0" step="0.01" value={packageDraft ?? (base != null && Number.isSafeInteger(base) && factor > 0 ? numberText(base * factor) : "")}
            onChange={e => changePackage(e.target.value)} onBlur={() => setPackageDraft(null)} />
        </Field>
      </div>
      <p className="mt-1 text-xs">Embalagem com {factor > 0 ? factor : "—"} unidades. {packageError}</p>
    </Card>
    <Card title="Descontos deste produto" collapsible description={enabled ? "Desconto habilitado para vendas." : "Desconto desabilitado. A venda utiliza o preço original."}>
      <label className="mb-3 flex items-center gap-2 font-semibold">
        <input className="w-auto" type="checkbox" checked={enabled} disabled={!canManage} onChange={e => setEnabled(e.target.checked)} />
        Habilitar descontos para este produto
      </label>
      {!canManage && <p className="mb-3 text-xs">Somente o administrador pode habilitar ou desabilitar descontos.</p>}
      <div className="space-y-2">
        {methods.map(method => {
          const row = rows[method.id] || { mode:"amount", value:"" };
          const price = encoded.find(item => item.id === method.id)?.price ?? base;
          return <section key={method.id} className="grid items-end gap-2 rounded-lg border border-slate-300 p-2 sm:grid-cols-[1fr_1fr_1fr_1fr] dark:border-slate-700">
            <p className="self-center font-semibold">{method.label}</p>
            <Field label="Tipo de ajuste" icon={productFieldSymbols.Layers3}><select value={row.mode} onChange={e => {
              const mode = e.target.value;
              update(method.id, { mode, value:convertAdjustment(base, row.mode, row.value, mode) });
            }}>
              <option value="amount">Desconto em R$</option><option value="percent">Desconto em %</option><option value="price">Preço final em R$</option>
            </select></Field>
            <Field completion={enabled && !row.value.trim() ? "optional" : ""} icon={productFieldSymbols.Percent} label={row.mode === "price" ? "Preço final" : row.mode === "percent" ? "Desconto (%)" : "Desconto (R$)"}>
              <input type="text" inputMode="decimal" value={row.value} placeholder="Sem ajuste"
                onChange={e => update(method.id, { value:e.target.value })} />
            </Field>
            <p className="self-center text-sm">{enabled ? "Aplicado" : "Se habilitado"} <b>{price != null && Number.isSafeInteger(price) ? "R$ " + numberText(price).replace(".", ",") : "—"}</b></p>
          </section>;
        })}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    </Card>
  </div>;
}

