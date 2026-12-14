import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { autocompleteMatches } from "../domain/tableTools";
/** Combobox de seleção real: digitar pesquisa, mas somente escolher uma opção envia o ID. */
export function Autocomplete({
  options,
  value,
  defaultValue = "",
  onChange,
  name,
  required = false,
  disabled = false,
  placeholder,
  id,
  onPendingChange,
  renderOption,
  trailingAction,
  "aria-label": ariaLabel,
  "aria-labelledby": labelledBy,
}) {
  const { t } = useTranslation(),
    uid = useId(),
    listId = uid + "-list";
  const [internal, setInternal] = useState(defaultValue),
    [query, setQuery] = useState(""),
    [open, setOpen] = useState(false),
    [active, setActive] = useState(-1);
  const input = useRef(null),
    emitted = useRef(null);
  const selectedId = value === undefined ? internal : value,
    selected = options.find((o) => o.value === selectedId),
    hasSelected = Boolean(selected);
  const matches = autocompleteMatches(
      options,
      selected && query === selected.label ? "" : query,
    ),
    visible = matches.slice(0, 20);
  useEffect(() => {
    if (emitted.current !== selectedId) setQuery(selected?.label || "");
    emitted.current = null;
  }, [selectedId, selected?.label]);
  useEffect(() => {
    input.current?.setCustomValidity(
      (required && !hasSelected) || (query && query !== selected?.label)
        ? t("stockUX.chooseOption")
        : "",
    );
  }, [required, selectedId, selected, hasSelected, query, t]);
  useEffect(() => {
    onPendingChange?.(!!query && query !== selected?.label);
  }, [query, selected?.label, onPendingChange]);
  useEffect(() => {
    if (open && active >= 0)
      document
        .getElementById(listId + "-" + active)
        ?.scrollIntoView({ block: "nearest" });
  }, [active, listId, open]);
  function emit(next) {
    emitted.current = next;
    if (value === undefined) setInternal(next);
    onChange?.(next);
  }
  function choose(option) {
    setQuery(option.label);
    emit(option.value);
    setOpen(false);
    setActive(-1);
  }
  return (
    <div className="relative min-w-0">
      {name && (
        <input type="hidden" name={name} value={selected?.value || ""} />
      )}
      <div className="flex min-w-0 items-center gap-2">
        <input
          ref={input}
          id={id || uid}
          aria-labelledby={labelledBy}
          aria-label={ariaLabel}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={
            open && active >= 0 ? listId + "-" + active : undefined
          }
          className="min-w-0 flex-1"
          autoComplete="off"
          disabled={disabled}
          required={required}
          placeholder={placeholder || t("stockUX.autocompletePlaceholder")}
          value={query}
          onFocus={() => {
            setOpen(true);
            setActive(-1);
          }}
          onBlur={() => {
            setOpen(false);
            setActive(-1);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            emit("");
            setOpen(true);
            setActive(-1);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setOpen(true);
              setActive((old) =>
                e.key === "ArrowDown"
                  ? Math.min(visible.length - 1, old + 1)
                  : Math.max(0, old - 1),
              );
            } else if (e.key === "Enter" && open) {
              e.preventDefault();
              if (visible[active >= 0 ? active : 0])
                choose(visible[active >= 0 ? active : 0]);
            } else if (e.key === "Escape") {
              e.preventDefault();
              setOpen(false);
            }
          }}
        />
        {(query || selectedId) && (
          <button
            type="button"
            disabled={disabled}
            aria-label={t("stockUX.clearOption")}
            className="shrink-0 rounded-lg border border-slate-300 dark:border-slate-600 p-2"
            onClick={() => {
              emit("");
              setQuery("");
              input.current?.focus();
            }}
          >
            ×
          </button>
        )}
        {trailingAction}
      </div>
      {open && (
        <div
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 z-20 mt-1 max-h-72 overflow-y-auto rounded-xl border border-slate-300 dark:border-slate-600 bg-surface p-1 shadow-xl"
        >
          {visible.map((option, index) => (
            <div
              role="option"
              id={listId + "-" + index}
              key={option.value}
              aria-selected={option.value === selectedId}
              className={`cursor-pointer rounded-lg px-3 py-2 text-sm ${active === index ? "bg-mist font-semibold" : "hover:bg-mist"}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(option)}
            >
              {renderOption ? renderOption(option) : (
                <>
                  <span className="block break-words">{option.label}</span>
                  {option.description && (
                    <span className="text-xs text-slate-500 dark:text-slate-300">
                      {option.description}
                    </span>
                  )}
                </>
              )}
            </div>
          ))}
          {!visible.length && (
            <p className="p-3 text-sm">{t("stockUX.noOptions")}</p>
          )}
          {matches.length > 20 && (
            <p className="p-3 text-xs text-slate-500 dark:text-slate-300">
              {t("stockUX.refine", { count: matches.length })}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
