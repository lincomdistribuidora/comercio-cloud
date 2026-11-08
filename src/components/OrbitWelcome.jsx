import { X, Globe, Instagram, CircleHelp } from "lucide-react";
import { Button } from "./ui";
import { OrbiAvatar } from "./OrbiAvatar";

/** Primeira orientação do Orbit após a configuração inicial da empresa. */
export function OrbitWelcome({ onDismiss, onOpenWebsite }) {
  return (
    <section className="relative mb-6 rounded-2xl border border-cyan-800/30 bg-gradient-to-br from-cyan-50 to-white p-5 shadow-sm dark:from-cyan-950/40 dark:to-slate-900">
      <button type="button" onClick={onDismiss} aria-label="Ocultar apresentação do Orbit" className="absolute right-3 top-3 rounded-lg p-2 text-slate-500 hover:bg-black/5 dark:hover:bg-white/10"><X size={18} /></button>
      <div className="flex items-start gap-3 pr-8">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-cyan-700"><div className="origin-top-left scale-50"><OrbiAvatar /></div></div>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">Seu guia está por aqui</p>
          <h2 className="mt-1 text-xl font-semibold">Olá! Eu sou o Orbit.</h2>
          <p className="mt-2 max-w-3xl text-sm text-slate-600 dark:text-slate-300">Sua empresa já tem uma estrutura inicial baseada nos segmentos que você escolheu. Agora personalize o site, confira os módulos habilitados e conecte o Instagram profissional da empresa quando estiver pronto.</p>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200/80 bg-white/70 p-3 text-sm dark:border-slate-700 dark:bg-slate-900/50"><Globe size={18} className="mb-2 text-cyan-700 dark:text-cyan-300" /><b>Seu site</b><p className="mt-1 text-xs text-slate-500 dark:text-slate-300">Revise a chamada principal, a apresentação e a mensagem do WhatsApp antes de publicar.</p></div>
        <div className="rounded-xl border border-slate-200/80 bg-white/70 p-3 text-sm dark:border-slate-700 dark:bg-slate-900/50"><Instagram size={18} className="mb-2 text-cyan-700 dark:text-cyan-300" /><b>Instagram</b><p className="mt-1 text-xs text-slate-500 dark:text-slate-300">A conexão requer conta profissional Business ou Creator, vinculada à Página do Facebook. Conta pessoal não funciona.</p></div>
        <div className="rounded-xl border border-slate-200/80 bg-white/70 p-3 text-sm dark:border-slate-700 dark:bg-slate-900/50"><CircleHelp size={18} className="mb-2 text-cyan-700 dark:text-cyan-300" /><b>Ajuda passo a passo</b><p className="mt-1 text-xs text-slate-500 dark:text-slate-300">Quando precisar, clique em “Ajuda passo a passo” no menu lateral para me chamar novamente.</p></div>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button type="button" onClick={onOpenWebsite}>Configurar meu site</Button>
        <Button type="button" secondary onClick={onDismiss}>Entendi, ocultar apresentação</Button>
      </div>
    </section>
  );
}
