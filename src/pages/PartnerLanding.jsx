import { useMemo, useState } from "react";
import { ArrowRight, BadgeCheck, TrendingUp, Gift, Handshake, Link2, ShieldCheck, Users, Wallet } from "lucide-react";

const money = value => Number(value || 0).toLocaleString("pt-BR", {
  style: "currency", currency: "BRL", maximumFractionDigits: 2,
});

export function PartnerLanding() {
  const [gross, setGross] = useState(100);
  const [fee, setFee] = useState(4);
  const calculation = useMemo(() => {
    const safeGross = Math.max(0, Number(gross) || 0);
    const safeFee = Math.min(safeGross, Math.max(0, Number(fee) || 0));
    const net = Math.max(0, safeGross - safeFee);
    return { gross: safeGross, fee: safeFee, net, partner: net * .5, reserve: net * .2, operation: net * .3 };
  }, [gross, fee]);

  return (
    <div className="min-h-screen bg-[#0c171d] text-slate-100">
      <header className="border-b border-white/10 bg-[#12232b]">
        <nav className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <a href="/#/home" className="text-2xl font-bold tracking-tight text-emerald-400">◉ Órbita</a>
          <div className="flex items-center gap-5 text-sm">
            <a href="/#/home" className="text-slate-300 hover:text-white">Conhecer a Órbita</a>
            <a href="/#/parceiros/cadastro" className="rounded-xl bg-emerald-500 px-5 py-3 font-semibold text-slate-950 hover:bg-emerald-400">Entrar / Cadastrar</a>
          </div>
        </nav>
      </header>
      <main>
        <section className="relative overflow-hidden border-b border-white/10">
          <div className="pointer-events-none absolute -right-40 -top-40 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl" />
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 lg:grid-cols-[1.05fr_.95fr] lg:py-28">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-xs font-semibold uppercase tracking-[.18em] text-emerald-300"><Handshake size={15}/> Programa de parceiros Órbita</span>
              <h1 className="mt-7 max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">Indique empresas. <span className="text-emerald-400">Receba 50% da receita líquida.</span></h1>
              <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">Você apresenta a Órbita a novos negócios e participa de metade da receita líquida efetivamente recebida dos clientes que indicar, enquanto permanecer elegível ao programa.</p>
              <div className="mt-9 flex flex-wrap gap-3">
                <a href="/#/parceiros/cadastro" className="inline-flex items-center gap-3 rounded-xl bg-emerald-500 px-6 py-4 font-semibold text-slate-950 hover:bg-emerald-400">Quero ser parceiro <ArrowRight size={18}/></a>
                <button type="button" onClick={() => document.getElementById("como-funciona")?.scrollIntoView({ behavior: "smooth" })} className="rounded-xl border border-white/20 px-6 py-4 font-semibold text-white hover:bg-white/5">Ver como funciona</button>
              </div>
              <p className="mt-4 text-xs text-slate-400">Cadastro individual: não é necessário criar empresa ou loja na Órbita.</p>
            </div>
            <div className="rounded-3xl border border-emerald-300/20 bg-[#14262e] p-6 shadow-2xl shadow-black/20 sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <div><p className="text-sm text-slate-400">Sua participação</p><h2 className="mt-1 text-xl font-semibold">Cresça com 50% da receita líquida</h2></div>
                <div className="rounded-2xl bg-emerald-400/10 p-3 text-emerald-300"><TrendingUp size={27}/></div>
              </div>
              <div className="mt-8 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#0d1b21] p-5"><Users className="text-emerald-400"/><p className="mt-4 text-4xl font-semibold">50%</p><p className="mt-1 text-sm text-slate-400">Da receita líquida para o parceiro</p></div>
                <div className="rounded-2xl bg-[#0d1b21] p-5"><Gift className="text-emerald-400"/><p className="mt-4 text-4xl font-semibold">20%</p><p className="mt-1 text-sm text-slate-400">Reserva de bonificação anual</p></div>
              </div>
              <ul className="mt-6 space-y-3 text-sm text-slate-300">
                <li className="flex gap-3"><BadgeCheck className="shrink-0 text-emerald-400"/> Comissão recorrente sobre pagamentos confirmados</li>
                <li className="flex gap-3"><BadgeCheck className="shrink-0 text-emerald-400"/> Link individual e acompanhamento das indicações</li>
                <li className="flex gap-3"><BadgeCheck className="shrink-0 text-emerald-400"/> Ranking de desempenho e bonificação anual</li>
              </ul>
            </div>
          </div>
        </section>

        <section id="como-funciona" className="mx-auto max-w-7xl px-6 py-20">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[.18em] text-emerald-400">Divisão transparente</p>
            <h2 className="mt-3 text-3xl font-semibold sm:text-4xl">A tarifa é descontada. O líquido é dividido.</h2>
            <p className="mt-4 leading-relaxed text-slate-400">Primeiro são descontadas as tarifas do meio de pagamento. Sobre o valor líquido restante, a divisão é sempre 50% para o parceiro, 20% para a reserva de bonificação e 30% para a operação Órbita.</p>
          </div>
          <div className="mt-9 grid gap-4 md:grid-cols-3">
            <article className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-6"><Wallet className="text-emerald-400" size={26}/><p className="mt-4 text-4xl font-semibold text-emerald-300">50%</p><h3 className="mt-2 font-semibold">Parceiro</h3><p className="mt-2 text-sm text-slate-300">Sua comissão sobre a receita líquida dos clientes indicados.</p></article>
            <article className="rounded-2xl border border-white/10 bg-[#14232a] p-6"><Gift className="text-emerald-400" size={26}/><p className="mt-4 text-4xl font-semibold">20%</p><h3 className="mt-2 font-semibold">Reserva de bonificação</h3><p className="mt-2 text-sm text-slate-400">Fundo interno para a bonificação anual, distribuída conforme o ranking e os pesos do programa.</p></article>
            <article className="rounded-2xl border border-white/10 bg-[#14232a] p-6"><ShieldCheck className="text-emerald-400" size={26}/><p className="mt-4 text-4xl font-semibold">30%</p><h3 className="mt-2 font-semibold">Operação Órbita</h3><p className="mt-2 text-sm text-slate-400">Parcela destinada à operação, evolução e atendimento da plataforma.</p></article>
          </div>
          <div className="mt-10 rounded-3xl border border-white/10 bg-[#12232b] p-6 sm:p-8">
            <h3 className="text-xl font-semibold">Simule a divisão de um pagamento</h3>
            <p className="mt-2 text-sm text-slate-400">Exemplo ilustrativo. Informe o valor bruto e a tarifa do gateway.</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="text-sm text-slate-300">Pagamento bruto (R$)<input className="mt-2 w-full rounded-xl border border-white/15 bg-[#0d1b21] px-3 py-3 text-white" type="number" min="0" step="0.01" value={gross} onChange={e=>setGross(e.target.value)}/></label>
              <label className="text-sm text-slate-300">Tarifa do gateway (R$)<input className="mt-2 w-full rounded-xl border border-white/15 bg-[#0d1b21] px-3 py-3 text-white" type="number" min="0" step="0.01" value={fee} onChange={e=>setFee(e.target.value)}/></label>
            </div>
            <div className="mt-6 grid gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-[#0d1b21] p-4"><p className="text-xs text-slate-400">Valor líquido</p><p className="mt-2 text-xl font-semibold">{money(calculation.net)}</p></div>
              <div className="rounded-xl bg-emerald-400/10 p-4"><p className="text-xs text-emerald-200">Parceiro · 50%</p><p className="mt-2 text-xl font-semibold text-emerald-300">{money(calculation.partner)}</p></div>
              <div className="rounded-xl bg-[#0d1b21] p-4"><p className="text-xs text-slate-400">Bonificação · 20%</p><p className="mt-2 text-xl font-semibold">{money(calculation.reserve)}</p></div>
              <div className="rounded-xl bg-[#0d1b21] p-4"><p className="text-xs text-slate-400">Operação · 30%</p><p className="mt-2 text-xl font-semibold">{money(calculation.operation)}</p></div>
            </div>
            <p className="mt-4 text-xs text-slate-500">Exemplo: R$ 100,00 de pagamento menos R$ 4,00 de tarifa = R$ 96,00 líquidos. O parceiro recebe R$ 48,00; a reserva recebe R$ 19,20; e a operação recebe R$ 28,80.</p>
          </div>
        </section>

        <section className="border-y border-white/10 bg-[#12232b]">
          <div className="mx-auto grid max-w-7xl gap-12 px-6 py-20 lg:grid-cols-2">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[.18em] text-emerald-400">Reconhecimento anual</p>
              <h2 className="mt-3 text-3xl font-semibold sm:text-4xl">Quem gera mais resultado tem mais peso.</h2>
              <p className="mt-5 leading-relaxed text-slate-300">A reserva de 20% é destinada à bonificação anual dos parceiros. O ranking considera o resultado dos clientes efetivamente pagantes indicados. A primeira metade do ranking recebe peso 2; a segunda metade recebe peso 1. A distribuição é proporcional aos pesos elegíveis e depende do fechamento anual, da conciliação financeira e do regulamento vigente.</p>
              <div className="mt-6 flex gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-5"><ShieldCheck className="shrink-0 text-emerald-400"/><p className="text-sm text-slate-300">A bonificação não é uma comissão mensal adicional nem um valor garantido. Ela depende de pagamentos confirmados, estornos, custos conciliados, elegibilidade e aprovação do fechamento anual.</p></div>
            </div>
            <div className="rounded-3xl border border-white/10 bg-[#0c1a20] p-6 sm:p-8">
              <h3 className="text-xl font-semibold">Como participar</h3>
              <div className="mt-6 space-y-5">
                <div className="flex gap-4"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-400/10 font-semibold text-emerald-300">1</span><div><p className="font-semibold">Faça seu cadastro</p><p className="mt-1 text-sm text-slate-400">Informe seus dados e configure o recebimento conforme as etapas de validação.</p></div></div>
                <div className="flex gap-4"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-400/10 font-semibold text-emerald-300">2</span><div><p className="font-semibold">Indique empresas</p><p className="mt-1 text-sm text-slate-400">Compartilhe seu link individual com empresas que possam aproveitar a plataforma.</p></div></div>
                <div className="flex gap-4"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-400/10 font-semibold text-emerald-300">3</span><div><p className="font-semibold">Acompanhe seus resultados</p><p className="mt-1 text-sm text-slate-400">Consulte clientes, pagamentos confirmados, comissões e posição no ranking.</p></div></div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-20">
          <div className="rounded-3xl bg-gradient-to-r from-emerald-500 to-teal-400 p-8 text-slate-950 sm:flex sm:items-center sm:justify-between sm:p-12">
            <div><h2 className="text-3xl font-semibold">Cresça junto com a Órbita.</h2><p className="mt-2 max-w-xl text-sm text-slate-800">Indique empresas e receba 50% da receita líquida dos clientes que você trouxer para a plataforma.</p></div>
            <a href="/#/parceiros/cadastro" className="mt-6 inline-flex items-center gap-3 rounded-xl bg-slate-950 px-6 py-4 font-semibold text-white sm:mt-0">Quero ser parceiro <ArrowRight size={18}/></a>
          </div>
        </section>
      </main>
      <footer className="border-t border-white/10 px-6 py-8 text-center text-xs text-slate-500">Órbita · Programa de Parceiros · Condições sujeitas ao regulamento de parceria vigente.</footer>
    </div>
  );
}
