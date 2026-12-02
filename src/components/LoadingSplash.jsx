import { CompanyLogo } from "./CompanyLogo";

/** Tela de transição enquanto a sessão e o espaço de trabalho são preparados. */
export function LoadingSplash({ tenantId = "", settings = null, message = "Carregando..." }) {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-6 text-slate-800 dark:bg-slate-950 dark:text-slate-100">
      <div className="flex flex-col items-center gap-5 text-center" role="status" aria-live="polite">
        <div className="grid h-24 w-24 place-items-center rounded-3xl border border-cyan-200 bg-white shadow-lg shadow-cyan-900/10 dark:border-slate-700 dark:bg-slate-900">
          <div className="motion-safe:animate-spin">
            {settings?.logoId && tenantId ? (
              <CompanyLogo tenantId={tenantId} settings={settings} loading />
            ) : (
              <span className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 text-4xl font-bold text-slate-950 shadow-lg shadow-cyan-500/20">◉</span>
            )}
          </div>
        </div>
        <div>
          <p className="text-base font-semibold">{message}</p>
          <span className="mt-3 inline-flex items-center gap-1.5" aria-hidden="true">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-500" />
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-500 [animation-delay:150ms]" />
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-500 [animation-delay:300ms]" />
          </span>
        </div>
      </div>
    </main>
  );
}
