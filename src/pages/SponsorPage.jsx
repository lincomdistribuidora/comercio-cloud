import { ArrowLeft, ArrowUpRight, BadgeCheck, Handshake, HeartHandshake, ShieldCheck } from "lucide-react";

const sponsorships = [
  { amount: 100, label: "Patrocínio Órbita", description: "Uma contribuição para apoiar a evolução e a presença da Órbita." },
  { amount: 1000, label: "Cota de patrocínio", description: "Uma cota de apoio para empresas que desejam fortalecer o projeto." },
  { amount: 2000, label: "Cota de patrocínio", description: "Uma contribuição ampliada para apoiar o desenvolvimento da plataforma." },
  { amount: 3000, label: "Cota de patrocínio", description: "A cota de maior valor para apoiar a expansão da Órbita." },
];

const money = value => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const whatsappUrl = (amount, isTest = false) => {
  const description = isTest
    ? "Quero realizar o patrocínio de teste interno de R$ 1,00. Por favor, envie as instruções para pagamento via Pix."
    : `Tenho interesse na cota de patrocínio de ${money(amount)}. Por favor, envie as informações e as instruções para pagamento via Pix.`;
  return `https://wa.me/5527988792730?text=${encodeURIComponent(description)}`;
};

export function SponsorPage() {
  return (
    <div className="min-h-screen bg-[#081321] text-slate-100">
      <header className="border-b border-white/10 bg-[#0b1928]">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <a href="/#/home" className="text-xl font-bold tracking-tight text-cyan-200">◉ Órbita</a>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <a href="/#/home" className="rounded-lg px-3 py-2 text-slate-300 hover:bg-white/5">Conhecer a plataforma</a>
            <a href="/#/parceiros" className="rounded-lg px-3 py-2 text-slate-300 hover:bg-white/5">Programa de parceiros</a>
            <a href="/#/app" className="rounded-lg border border-white/15 px-3 py-2 text-slate-200 hover:bg-white/5">Voltar à minha conta</a>
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl space-y-12 px-5 py-12 sm:px-8 sm:py-16">
        <section className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-300/10 px-4 py-2 text-xs font-semibold uppercase tracking-[.16em] text-cyan-200">
            <HeartHandshake size={16}/> Patrocínio Órbita
          </span>
          <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl">Apoie o crescimento da Órbita.</h1>
          <p className="mt-5 text-lg leading-relaxed text-slate-300">
            Sua contribuição ajuda a fortalecer o desenvolvimento e a expansão de uma plataforma criada para apoiar negócios de diferentes segmentos.
          </p>
          <p className="mt-3 text-sm text-slate-400">Escolha uma das cotas de patrocínio e solicite as instruções para pagamento via Pix.</p>
        </section>

        <section aria-labelledby="sponsorship-options">
          <div className="mb-6 text-center">
            <h2 id="sponsorship-options" className="text-2xl font-semibold">Cotas de patrocínio</h2>
            <p className="mt-2 text-sm text-slate-400">Contribuições nos valores definidos para o programa.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {sponsorships.map((item, index) => (
              <article key={item.amount} className={`flex flex-col rounded-2xl border p-6 ${index === 3 ? "border-cyan-300/50 bg-cyan-300/[.08]" : "border-white/10 bg-[#102033]"}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-cyan-200">{item.label}</span>
                  {index === 3 && <BadgeCheck size={19} className="text-cyan-200" aria-label="Maior cota"/>}
                </div>
                <p className="mt-5 text-3xl font-bold tracking-tight">{money(item.amount)}</p>
                <p className="mt-3 min-h-16 flex-1 text-sm leading-relaxed text-slate-400">{item.description}</p>
                <a href={whatsappUrl(item.amount)} target="_blank" rel="noreferrer" className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-cyan-300 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200 focus-visible:ring-offset-2 focus-visible:ring-offset-[#102033]">
                  Pedir instruções Pix <ArrowUpRight size={16}/>
                </a>
              </article>
            ))}
          </div>
        </section>

        {import.meta.env.DEV && (
        <section className="rounded-2xl border border-amber-300/25 bg-amber-300/[.06] p-6 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2 text-amber-200"><ShieldCheck size={19}/><h2 className="font-semibold">Teste interno de pagamento</h2></div>
              <p className="mt-3 text-3xl font-bold">R$ 1,00</p>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Valor reservado para validar o processo de patrocínio. Não é uma cota pública nem concede benefícios adicionais. Utilize somente quando estiver participando de um teste autorizado.
              </p>
            </div>
            <a href={whatsappUrl(1, true)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-200/40 bg-amber-200 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:ring-offset-2 focus-visible:ring-offset-[#081321]">
              Pedir Pix de teste <ArrowUpRight size={16}/>
            </a>
          </div>
        </section>
        )}

        <section className="grid gap-4 rounded-2xl border border-white/10 bg-[#0d1b2a] p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-8">
          <div>
            <h2 className="text-xl font-semibold">Como funciona o pagamento neste momento?</h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-400">
              A solicitação abre uma conversa com a equipe Órbita para receber as instruções de Pix. O checkout automático, a geração de QR Code e a confirmação automática pelo Mercado Pago ainda estão em implantação. Portanto, o pagamento não é iniciado nem confirmado dentro desta página.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-cyan-200"><Handshake size={20}/> Atendimento Órbita</div>
        </section>

        <div className="text-center">
          <a href="/#/home" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> Voltar ao site da Órbita</a>
        </div>
      </main>
      <footer className="border-t border-white/10 px-5 py-7 text-center text-xs text-slate-500">Órbita · Programa de Patrocínio</footer>
    </div>
  );
}
