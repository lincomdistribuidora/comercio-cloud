import { Children, cloneElement, createElement, createContext, isValidElement, useContext, useEffect, useId, useRef, useState } from "react";
import { ChevronDown, PanelsTopLeft, Search, ShoppingBag, Package, Users, Settings2, FileText, ChartNoAxesCombined, Wallet, Warehouse, CalendarDays } from "lucide-react";
import { useTranslation } from "react-i18next";
/** Ação principal compartilhada, com bloqueio durante requisições. */
export function Button({ children, secondary = false, className = "", disabled = false, ...props }) {
  return (
    <button
      {...props}
      disabled={disabled}
      className={`min-h-10 rounded-xl px-4 py-2.5 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 ${secondary ? "border border-slate-200 dark:border-slate-700 bg-surface hover:bg-slate-50 dark:hover:bg-slate-800" : "bg-[#147d64] text-white hover:bg-emerald-800"} ${disabled ? "cursor-not-allowed opacity-50" : ""} ${className}`}
    >
      {children}
    </button>
  );
}
/** Campo acessível; name e validação seguem o formulário nativo. */
export function Field({ label, children, action, hint, ...props }) {
  const generatedId = useId();
  const [colorValue, setColorValue] = useState(props.value || props.defaultValue || "#000000");
  const [validationError, setValidationError] = useState("");
  const childList = Children.toArray(children);
  const isNativeControl = (child) =>
    isValidElement(child) &&
    ["input", "select", "textarea"].includes(child.type);
  const firstNativeControlIndex = childList.findIndex(isNativeControl);
  const firstControl =
    firstNativeControlIndex >= 0
      ? childList[firstNativeControlIndex]
      : childList.length === 1 && isValidElement(childList[0])
        ? childList[0]
        : null;
  const controlId = props.id || firstControl?.props.id || generatedId;
  const labelId = controlId + "-label";
  const hintId = controlId + "-hint";
  const errorId = controlId + "-error";
  const describedBy = [hint && hintId, validationError && errorId].filter(Boolean).join(" ") || undefined;
  const required = props.required || firstControl?.props.required;
  const fieldLabel = <>{label}{required && <span aria-hidden="true" className="ml-1 text-red-600 dark:text-red-400">*</span>}</>;
  const isColor = props.type === "color";
  const displayedColor = props.value || colorValue;
  return (
    <div className="block space-y-1.5 text-sm font-medium"
      onInvalidCapture={event => setValidationError(event.target.validationMessage || "")}
      onChangeCapture={() => { if (validationError) setValidationError(""); }}>
      {action ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label id={labelId} htmlFor={controlId}>{fieldLabel}</label>
          {action}
        </div>
      ) : (
        <label id={labelId} htmlFor={controlId}>{fieldLabel}</label>
      )}
      {isColor ? (
        <div
          className="orbita-color-picker relative flex h-12 w-full items-center overflow-hidden rounded-xl border border-slate-300 dark:border-slate-600"
          style={{ backgroundColor: displayedColor }}
        >
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center rounded-md bg-black/45 px-2 text-xs font-bold tracking-wide text-white">
            {String(displayedColor).toUpperCase()}
          </span>
          <input
            {...props}
            type="color"
            id={controlId}
            aria-labelledby={labelId}
            aria-describedby={describedBy}
            aria-invalid={validationError ? true : undefined}
            value={displayedColor}
            defaultValue={undefined}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            style={{ width: "100%", height: "100%", minHeight: "3rem" }}
            onChange={(event) => {
              setColorValue(event.target.value);
              props.onChange?.(event);
            }}
          />
        </div>
      ) : children ? (
        Children.map(children, (child, index) => {
          if (!isValidElement(child)) return child;
          if (["input", "select", "textarea"].includes(child.type)) {
            return cloneElement(child, {
              id: child.props.id || (index === firstNativeControlIndex ? controlId : controlId + "-" + index),
              name: child.props.name || props.name,
              autoComplete: child.props.autoComplete || props.autoComplete,
              "aria-labelledby": child.props["aria-labelledby"] || labelId,
              "aria-describedby": [child.props["aria-describedby"], describedBy].filter(Boolean).join(" ") || undefined,
              "aria-invalid": validationError ? true : child.props["aria-invalid"],
              className: child.props.type === "color"
                ? "orbita-color-control " + (child.props.className || "")
                : child.props.className,
            });
          }
          if (childList.length === 1) {
            return cloneElement(child, {
              id: child.props.id || controlId,
              name: child.props.name || props.name,
              autoComplete: child.props.autoComplete || props.autoComplete,
              "aria-labelledby": child.props["aria-labelledby"] || labelId,
              "aria-describedby": [child.props["aria-describedby"], describedBy].filter(Boolean).join(" ") || undefined,
            });
          }
          return child;
        })
      ) : (
        <input
          {...props}
          id={controlId}
          aria-labelledby={labelId}
          aria-describedby={describedBy}
          aria-invalid={validationError ? true : undefined}
          onChange={props.onChange}
        />
      )}
      {hint && <p id={hintId} className="text-xs font-normal text-slate-600 dark:text-slate-300">{hint}</p>}
      {validationError && <p id={errorId} role="alert" className="text-xs text-red-700 dark:text-red-300">{validationError}</p>}
      {isColor && <output className="block text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">{String(displayedColor).toUpperCase()}</output>}
    </div>
  );
}
// O padrão é restrito ao espaço de trabalho autenticado.
const WorkspaceCardContext = createContext(false);
export function WorkspaceCardLayout({ children }) {
  return <WorkspaceCardContext.Provider value={true}>{children}</WorkspaceCardContext.Provider>;
}
function workspaceCardIcon(title) {
  const text = typeof title === "string" ? title.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase() : "";
  if (/busc|filtro|search|filter|検索/.test(text)) return Search;
  if (/venda|sale|販売/.test(text)) return ShoppingBag;
  if (/produto|product|商品/.test(text)) return Package;
  if (/cliente|equipe|contato|customer|team|contact|顧客/.test(text)) return Users;
  if (/estoque|stock|inventory|在庫/.test(text)) return Warehouse;
  if (/finance|pagamento|preco|payment|price|支払/.test(text)) return Wallet;
  if (/agenda|agendamento|calendar|appointment|予定/.test(text)) return CalendarDays;
  if (/relatorio|resumo|report|summary|レポート/.test(text)) return ChartNoAxesCombined;
  if (/config|ajuste|setting|設定/.test(text)) return Settings2;
  if (/document|arquivo|file|documento/.test(text)) return FileText;
  return PanelsTopLeft;
}

/** Cartão de conteúdo com título opcional. */
export function Card({
  title,
  children,
  collapsible,
  defaultOpen,
  description = "",
  icon,
}) {
  const workspaceLayout = useContext(WorkspaceCardContext);
  const { t } = useTranslation();
  const first = Children.toArray(children).find(isValidElement);
  const alertContent = first && (first.props.role === "alert" || first.props.role === "status");
  const inferredTitle = first && ["h2", "h3", "p"].includes(first.type) && typeof first.props.children === "string"
    ? first.props.children : "";
  const automatic = workspaceLayout && collapsible === undefined && !alertContent;
  const canCollapse = collapsible ?? automatic;
  const displayTitle = title || inferredTitle || t("cardUX.details");
  const cardIcon = icon || workspaceCardIcon(displayTitle);
  const [isOpen, setIsOpen] = useState(defaultOpen ?? (automatic && !title));
  const previousTitle = useRef(title);
  useEffect(() => {
    if (automatic && previousTitle.current !== title) setIsOpen(true);
    previousTitle.current = title;
  }, [automatic, title]);
  const surface = "company-card min-w-0 rounded-2xl border border-slate-200 dark:border-slate-700 bg-surface shadow-sm";
  if (canCollapse) {
    return (
      <details
        open={isOpen}
        onToggle={(event) => {
          if (event.target === event.currentTarget) setIsOpen(event.currentTarget.open);
        }}
        className={surface}
      >
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 items-center gap-3">
            {workspaceLayout && <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-lg bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300">{createElement(cardIcon, { size: 18 })}</span>}
            <span className="min-w-0">
              <span className="block font-semibold">{displayTitle}</span>
              {description && <span className="mt-0.5 block text-xs font-normal text-slate-600 dark:text-slate-300">{description}</span>}
            </span>
          </span>
          <span className={`grid size-9 shrink-0 place-items-center rounded-full border border-slate-200 bg-surface text-slate-600 transition-transform duration-200 dark:border-slate-700 dark:text-slate-200 ${isOpen ? "rotate-180" : ""}`}>
            <ChevronDown size={18} aria-hidden="true" />
          </span>
        </summary>
        <div className="border-t border-slate-200 p-5 dark:border-slate-700">{children}</div>
      </details>
    );
  }
  return (
    <section className={`${surface} p-5`}>
      {title && <h2 className="mb-4 font-semibold">{title}</h2>}
      {children}
    </section>
  );
}
/** Estado vazio reutilizado nas tabelas. */
export function Empty() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage || i18n.language || "";
  const hint = language.startsWith("ja") ? "絞り込みを使用した場合は、条件を変更してください。"
    : language.startsWith("en") ? "If you applied filters, try adjusting them."
      : "Se usou filtros, tente ajustá-los.";
  return (
    <div className="space-y-1 py-8 text-center text-sm text-slate-600 dark:text-slate-300">
      <p className="font-semibold">{t("empty")}</p><p>{hint}</p>
    </div>
  );
}
/** Grade horizontal que preserva legibilidade em telas pequenas. */
export function Table({ headers, children, empty, sort, onSort }) {
  return (
    <div className="overflow-x-auto">
      {empty ? (
        <Empty />
      ) : (
        <table className="w-full whitespace-nowrap text-left text-sm">
          <thead>
            <tr>
              {headers.map((h, index) => (
                <th
                  key={typeof h === "string" ? h : h.key || index}
                  aria-sort={
                    typeof h === "object" && sort?.key === h.key
                      ? sort.direction === "asc"
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                  className="border-b px-3 py-3 text-xs font-medium text-slate-500 dark:text-slate-300"
                >
                  {typeof h === "object" ? (
                    <button
                      type="button"
                      onClick={() => onSort?.(h.key)}
                      className="inline-flex items-center gap-2 text-left"
                    >
                      {h.label}
                      <span aria-hidden="true">
                        {sort?.key === h.key
                          ? sort.direction === "asc"
                            ? "↑"
                            : "↓"
                          : "↕"}
                      </span>
                    </button>
                  ) : (
                    h
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      )}
    </div>
  );
}
export function Cell({ children }) {
  return (
    <td className="border-b border-slate-100 dark:border-slate-700 px-3 py-4">
      {children}
    </td>
  );
}


