import { ChevronDown } from "lucide-react";

/** Seção expansível reutilizável para formulários e áreas com conteúdo complementar. */
export function CollapsibleSection({
  title,
  description,
  children,
  defaultOpen = false,
  className = "",
  contentClassName = "border-t border-slate-200 p-4 sm:p-5 dark:border-slate-700",
}) {
  return (
    <details
      open={defaultOpen}
      className={`group overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 shadow-sm transition dark:border-slate-700 dark:bg-slate-900/40 ${className}`}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 transition hover:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500 dark:hover:bg-slate-800/70 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block font-semibold text-slate-800 dark:text-slate-100">
            {title}
          </span>
          {description && (
            <span className="mt-0.5 block text-xs font-normal leading-relaxed text-slate-600 dark:text-slate-300">
              {description}
            </span>
          )}
        </span>
        <span className="grid size-9 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 transition-transform duration-200 group-open:rotate-180 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
          <ChevronDown size={18} aria-hidden="true" />
        </span>
      </summary>
      <div className={contentClassName}>{children}</div>
    </details>
  );
}
