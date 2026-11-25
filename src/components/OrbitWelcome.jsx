import { X, Globe, Instagram, CircleHelp } from "lucide-react";
import { Button } from "./ui";
import { OrbiAvatar } from "./OrbiAvatar";

/** Apresentação contextual do Orbit após a configuração inicial. */
export function OrbitWelcome({ onDismiss, onOpenWebsite, onRestartTour }) {
  return (
    <section className="relative mb-6 rounded-2xl border border-cyan-800/30 bg-gradient-to-br from-cyan-50 to-white p-5 shadow-sm dark:from-cyan-950/40 dark:to-slate-900">
      <button type="button" onClick={onDismiss} aria-label="Ocultar apresentação do Orbit" className="absolute right-3 top-3 rounded-lg p-2 text-slate-500 hover:bg-black/5 dark:hover:bg-white/10"><X size={18} /></button>
      <div className="flex items-start gap-3 pr-8">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-cyan-700"><div className="origin-top-left scale-50"><OrbiAvatar /></div></div>
        <div><p className="text-xs font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">Seu guia está por aqui</p>
          <h2 className="mt-1 text-xl font-semibold">Olá! Eu sou o Orbit.</h2>
          <p className="mt-2 max-w-3xl text-sm text-slate-600 dark:text-slate-300">Sua empresa já tem uma estrutura inicial baseada nos segmentos escolhidos. Revise o site, confira os módulos e conecte o Instagram profissional quando estiver pronto.</p>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200/80 bg-white/70 p-3 text-sm dark:border-slate-700 dark:bg-slate-900/50"><Globe size={18} className="mb-2 text-cyan-700 dark:text-cyan-300" /><b>Seu site</b><p className="mt-1 text-xs text-slate-500 dark:text-slate-300">Revise a chamada principal, a apresentação e a mensagem do WhatsApp antes de publicar.</p></div>
        <div className="rounded-xl border border-slate-200/80 bg-white/70 p-3 text-sm dark:border-slate-700 dark:bg-slate-900/50"><Instagram size={18} className="mb-2 text-cyan-700 dark:text-cyan-300" /><b>Instagram</b><p className="mt-1 text-xs text-slate-500 dark:text-slate-300">É necessária conta Business ou Creator vinculada a uma Página do Facebook. Conta pessoal não funciona.</p></div>
        <div className="rounded-xl border border-slate-200/80 bg-white/70 p-3 text-sm dark:border-slate-700 dark:bg-slate-900/50"><CircleHelp size={18} className="mb-2 text-cyan-700 dark:text-cyan-300" /><b>Ajuda passo a passo</b><p className="mt-1 text-xs text-slate-500 dark:text-slate-300">Reabra esta apresentação quando quiser rever os próximos passos.</p></div>
      </div>
      <div className="mt-4 rounded-xl border border-cyan-300/30 bg-cyan-300/10 p-4">
        <p className="text-sm font-semibold text-slate-800 dark:text-cyan-100">Quer divulgar sua empresa na Órbita?</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">Se desejar, você pode apoiar a plataforma e habilitar a divulgação da logo da sua empresa na vitrine da página inicial. A participação é opcional.</p>
        <a href="/#/patrocinador" className="mt-3 inline-flex rounded-lg bg-cyan-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-800 dark:bg-cyan-300 dark:text-slate-950 dark:hover:bg-cyan-200">Quero ser patrocinador</a>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button type="button" onClick={onOpenWebsite}>Configurar meu site</Button>
        <Button type="button" secondary onClick={onRestartTour}>Rever orientação</Button>
        <Button type="button" secondary onClick={onDismiss}>Entendi, ocultar</Button>
      </div>
    </section>
  );
}
