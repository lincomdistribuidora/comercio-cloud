import { ChevronDown, Image, MessageCircle, Mic, Sparkles } from "lucide-react";

/** Aviso de recursos de IA em implementação, sem chamar provedores nem consumir cotas. */
export function OrbitAIStatus() {
  return (
    <details className="group rounded-xl border border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-100">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          <Sparkles size={18} aria-hidden="true" />
          <span>Recursos de IA em implementação para teste</span>
        </span>
        <span className="grid size-9 shrink-0 place-items-center rounded-full border border-amber-300 bg-white/70 transition-transform duration-200 group-open:rotate-180 dark:border-amber-700 dark:bg-amber-950">
          <ChevronDown size={18} aria-hidden="true" />
        </span>
      </summary>
      <div className="border-t border-amber-300 px-4 pb-4 dark:border-amber-700">
        <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
          <li className="flex items-start gap-2"><Image size={16} className="mt-0.5 shrink-0" aria-hidden="true" />Geração de fotos de produtos por provedor configurável.</li>
          <li className="flex items-start gap-2"><MessageCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />Orbit conversacional para orientar e preparar operações.</li>
          <li className="flex items-start gap-2"><Mic size={16} className="mt-0.5 shrink-0" aria-hidden="true" />Reconhecimento seguro do vendedor e proteção contra reprodução de voz.</li>
        </ul>
        <p className="mt-3 text-xs">
          Nesta prévia, o ditado do navegador e as regras do Orbit preenchem rascunhos revisáveis. Isso não autentica a pessoa, não grava perfil de voz nem salva operações. O provedor de IA será configurado em etapa posterior.
        </p>
      </div>
    </details>
  );
}
