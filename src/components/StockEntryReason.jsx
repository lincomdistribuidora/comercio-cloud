import { useState } from "react";
import { Button, Field } from "./ui";
import { validateStockEntryReasons } from "../../functions/src/domain/stockReasons.js";

export function StockEntryReason({ reasons, onManage }) {
  const [selection, setSelection] = useState("");
  const [custom, setCustom] = useState("");
  return <div className="space-y-2">
    <Field label="Motivo / referência">
      <select required value={selection} onChange={e => {
        const next = e.target.value;
        setSelection(next);
        setCustom(next === "__custom" || next === "" ? "" : reasons[Number(next)]);
      }}>
        <option value="">Selecione um motivo</option>
        {reasons.map((reason, index) => <option key={reason} value={String(index)}>{reason}</option>)}
        <option value="__custom">Informar outro motivo</option>
      </select>
    </Field>
    <input type="hidden" name="reason" value={custom.trim()} />
    {selection !== "" && <Field label="Motivo desta entrada (editável)" maxLength={200} required pattern={".*\\S.*"} value={custom} onChange={e => setCustom(e.target.value)} />}
    {onManage && <Button type="button" secondary onClick={onManage}>Gerenciar motivos</Button>}
  </div>;
}

export function StockEntryReasonsSettings({ value, onChange }) {
  const [error, setError] = useState("");
  function update(next) {
    onChange(next);
    try { validateStockEntryReasons(next); setError(""); }
    catch (e) { setError(e.message); }
  }
  return <div className="space-y-3">
    <p className="text-sm">Edite os motivos disponíveis nas entradas manuais de mercadoria. Alterações não modificam movimentos anteriores.</p>
    {value.map((reason, index) => <div key={index} className="flex items-end gap-2">
      <div className="min-w-0 flex-1"><Field label={"Motivo " + (index + 1)} value={reason} maxLength={200} required
        onChange={e => update(value.map((item, i) => i === index ? e.target.value : item))} /></div>
      <Button type="button" secondary disabled={value.length <= 1} onClick={() => update(value.filter((_, i) => i !== index))}>Remover</Button>
    </div>)}
    <Button type="button" secondary disabled={value.length >= 30} onClick={() => update([...value, ""])}>Adicionar motivo</Button>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
  </div>;
}
