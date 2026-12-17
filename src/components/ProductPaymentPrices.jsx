import { useState } from "react";
import { paymentChoices, validatePaymentPrices, discountPrice, unitFromPackage } from "../../functions/src/domain/paymentPrices.js";
import { Button, Card, Field } from "./ui";

const numberText = cents => (cents / 100).toFixed(2);
export function ProductPaymentPrices({ initial = [], settings, basePrice, packSize, onUnitPriceChange }) {
  const methods = paymentChoices([{ paymentPrices:initial }], settings);
  const [rows, setRows] = useState(() => Object.fromEntries((initial || []).map(row => [row.id, {
    mode:row.discount?.type || "price",
    value:numberText(row.discount?.value ?? row.price),
    label:row.label,
  }])));
  const [selected, setSelected] = useState(methods[0]?.id || "");
  const base = basePrice === "" || basePrice == null ? null : Math.round(Number(basePrice) * 100);
  const factor = Number(packSize);
  const [packageDraft, setPackageDraft] = useState(null);
  const [packageError, setPackageError] = useState("");
  const row = rows[selected] || { mode:"price", value:"" };
  const update = changes => setRows(old => ({ ...old, [selected]:{ ...row, ...changes } }));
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
    } catch { error = "Confira o preço e o desconto. O desconto deve respeitar o preço padrão e o limite de 100%."; }
  }
  try { validatePaymentPrices(encoded, base); } catch { error = "Confira os valores de pagamento."; }
  let preview = null;
  if (row.value !== "" && !error) preview = encoded.find(item => item.id === selected)?.price;
  function changePackage(value) {
    setPackageDraft(value);
    if (value === "") { setPackageError(""); return; }
    try {
      const cents = Math.round(Number(value) * 100);
      const unit = unitFromPackage(cents, factor);
      setPackageError(unit * factor !== cents ? "O total foi arredondado para centavos por unidade." : "");
      // O campo principal continua sendo a fonte do preço padrão.
      onUnitPriceChange(numberText(unit));
    } catch { setPackageError("Informe um valor e uma quantidade de embalagem válidos."); }
  }
  return <div className="space-y-3 sm:col-span-2 lg:col-span-3">
    <input type="hidden" name="paymentPrices" value={JSON.stringify(error ? null : encoded)} />
    <Card title="Preços e descontos por pagamento" collapsible description="Ajuste o preço ou desconto por forma aceita pela empresa.">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Preço da embalagem fechada">
          <input type="number" min="0" step="0.01" value={packageDraft ?? (base != null && Number.isSafeInteger(base) && factor > 0 ? numberText(base * factor) : "")}
            onChange={e => changePackage(e.target.value)} onBlur={() => setPackageDraft(null)} />
        </Field>
        <p className="self-end pb-2 text-xs text-slate-600 dark:text-slate-300">Embalagem com {factor > 0 ? factor : "—"} unidades. O preço por unidade-base acima é atualizado automaticamente. {packageError}</p>
        <Field label="Forma de pagamento"><select value={selected} onChange={e => setSelected(e.target.value)}>
          {methods.map(method => <option key={method.id} value={method.id}>{method.label}</option>)}
        </select></Field>
        <Field label="Tipo de ajuste"><select value={row.mode} onChange={e => update({ mode:e.target.value, value:"" })}>
          <option value="price">Preço final por unidade</option>
          <option value="amount">Desconto em reais por unidade</option>
          <option value="percent">Desconto percentual</option>
        </select></Field>
        <Field label={row.mode === "percent" ? "Desconto (%)" : row.mode === "amount" ? "Desconto por unidade" : "Preço final por unidade"}
          type="number" min="0" max={row.mode === "percent" ? "100" : undefined} step="0.01" value={row.value}
          placeholder="Usar preço padrão" onChange={e => update({ value:e.target.value })} />
        <div className="self-end pb-2 text-sm"> {preview != null ? <>Unidade: <b>{numberText(preview)}</b>{factor > 0 && <> · Embalagem: <b>{numberText(preview * factor)}</b></>}</> : "Sem ajuste: preço padrão."}</div>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
      <Button type="button" secondary className="mt-3" onClick={() => update({ value:"" })}>Limpar ajuste desta forma</Button>
      <div className="mt-3 space-y-1 text-xs">
        {encoded.filter(item => methods.some(method => method.id === item.id)).map(item =>
          <p key={item.id}>{item.label}: {numberText(item.price)} por unidade</p>)}
      </div>
    </Card>
  </div>;
}
