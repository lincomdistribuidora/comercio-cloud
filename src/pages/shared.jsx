import { Field } from "../components/ui";
/** Formata dinheiro conforme o estabelecimento, sem valores formatados na persistência. */
export function money(value, currency = "BRL", locale = "pt-BR") {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(
    (value || 0) / 100,
  );
}
/** Extrai campos textuais de um formulário nativo. */
export const form = (e) => Object.fromEntries(new FormData(e.currentTarget));
/** Estado visual, sem interferir na política de autorização. */
export function Badge({ pending, children }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs ${pending ? "bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300" : "bg-emerald-50 dark:bg-emerald-950 text-brand"}`}
    >
      {children}
    </span>
  );
}
/** Seleciona unidade-base ou embalagem cadastrada no produto. */
export function Packaging({ t, pack, setPack, p }) {
  return (
    <Field label={t("packaging")}>
      <select value={pack} onChange={(e) => setPack(e.target.value)}>
        <option value="unit">{p?.unit || t("products.unit")}</option>
        <option value="package">
          {p?.packName || t("products.pack")} ({p?.packSize || "—"})
        </option>
      </select>
    </Field>
  );
}
