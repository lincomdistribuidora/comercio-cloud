import { Image, MessageCircle, Mic, Sparkles } from "lucide-react";

/** Aviso de recursos de IA em implementação, sem chamar provedores nem consumir cotas. */
export function OrbitAIStatus() {
  return (
    <aside className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-100">
      <div className="flex items-center gap-2 font-semibold">
        <Sparkles size={18} aria-hidden="true" />
        <h3>Recursos de IA em implementação para teste</h3>
      </div>
      <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
        <li className="flex items-start gap-2"><Image size={16} className="mt-0.5 shrink-0" aria-hidden="true" />Geração de fotos de produtos por provedor configurável.</li>
        <li className="flex items-start gap-2"><MessageCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />Orbit conversacional para orientar e preparar operações.</li>
        <li className="flex items-start gap-2"><Mic size={16} className="mt-0.5 shrink-0" aria-hidden="true" />Reconhecimento seguro do vendedor e proteção contra reprodução de voz.</li>
      </ul>
      <p className="mt-3 text-xs">
        Nesta prévia, o ditado do navegador e as regras do Orbit preenchem rascunhos revisáveis. Isso não autentica a pessoa, não grava perfil de voz nem salva operações. O provedor de IA será configurado em etapa posterior.
      </p>
    </aside>
  );
}
