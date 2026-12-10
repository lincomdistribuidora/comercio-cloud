import { useMemo, useState } from "react";
import { ArrowRight, BadgeCheck, TrendingUp, Gift, Handshake, ShieldCheck, Users, Wallet } from "lucide-react";
import { LanguageSelector } from "../components/LanguageSelector";

const money = value => Number(value || 0).toLocaleString("pt-BR", {
  style: "currency", currency: "BRL", maximumFractionDigits: 2,
});

export function PartnerLanding() {
  const [monthlyPrice, setMonthlyPrice] = useState(100);
  const [customers, setCustomers] = useState(5);
  const [partners, setPartners] = useState(10);
  const calculation = useMemo(() => {
    const safePrice = Math.min(1000000, Math.max(0, Number(monthlyPrice) || 0));
    const safeCustomers = Math.min(10000, Math.max(0, Math.floor(Number(customers) || 0)));
    const safePartners = Math.min(1000, Math.max(2, Math.floor(Number(partners) || 10)));
    const gross = safePrice * safeCustomers;
    // Premissa exclusivamente ilustrativa; a tarifa real será obtida do provedor no pagamento.
    const estimatedFee = gross * .04;
    const net = Math.max(0, gross - estimatedFee);
    // Simula que todos os parceiros considerados tenham o mesmo resultado financeiro.
    const annualBonusPool = net * safePartners * 12 * .2;
    const firstHalfSize = Math.ceil(safePartners / 2);
    const secondHalfSize = Math.floor(safePartners / 2);
    const totalRankingWeight = firstHalfSize * 2 + secondHalfSize;
    const bestRankBonus = totalRankingWeight ? annualBonusPool * 2 / totalRankingWeight : 0;
    const lastRankBonus = totalRankingWeight ? annualBonusPool / totalRankingWeight : 0;
    return {
      monthlyPrice: safePrice,
      customers: safeCustomers,
      partners: safePartners,
      gross,
      estimatedFee,
      net,
      partner: net * .5,
      reserve: net * .2,
      operation: net * .3,
      annualBonusPool,
      bestRankBonus,
      lastRankBonus,
    };
  }, [monthlyPrice, customers, partners]);

  return (
    <div className="min-h-screen bg-[#0c171d] text-slate-100">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#12232b]/95 shadow-lg shadow-black/10 backdrop-blur-xl">
        <nav className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-6 py-5">
          <a href="/#/home" className="text-2xl font-bold tracking-tight text-emerald-400">◉ Órbita</a>
          <div className="flex flex-wrap items-center justify-end gap-2 text-sm font-semibold">
            <LanguageSelector compact />
            <a href="/#/home" className="rounded-xl border border-white/15 px-3 py-2 text-slate-100 hover:bg-white/5">Página inicial</a>
            <a href="/#/planos" className="rounded-xl border border-cyan-300/25 px-3 py-2 text-cyan-100 hover:bg-cyan-200/10">Planos</a>
            <a href="/#/login" className="rounded-xl bg-cyan-300 px-4 py-2.5 font-bold text-slate-950 hover:bg-cyan-200">Entrar como cliente Órbita</a>
            <a href="/#/parceiros/cadastro" className="rounded-lg px-2 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-300/10 hover:text-emerald-100">Seja sócio</a>
          </div>
        </nav>
      </header>
      <main>
        <section className="relative overflow-hidden border-b border-white/10">
          <div className="pointer-events-none absolute -right-40 -top-40 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl" />
          <div className="mx-auto grid max-w-[1600px] items-center gap-12 px-6 py-20 lg:grid-cols-[1.05fr_.95fr] lg:py-28">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-xs font-semibold uppercase tracking-[.18em] text-emerald-300"><Handshake size={15}/> Programa de sócios Órbita</span>
              <h1 className="mt-7 max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">Indique empresas. <span className="text-emerald-400">Receba 50% da receita líquida.</span></h1>
              <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">Você apresenta a Órbita a novos negócios e participa de metade da receita líquida efetivamente recebida dos clientes que indicar, enquanto permanecer elegível ao programa.</p>
              <div className="mt-9 flex flex-wrap gap-3">
                <a href="/#/parceiros/cadastro" className="inline-flex items-center gap-3 rounded-xl bg-emerald-500 px-6 py-4 font-semibold text-slate-950 hover:bg-emerald-400">Quero ser sócio <ArrowRight size={18}/></a>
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
                <div className="rounded-2xl bg-[#0d1b21] p-5"><Users className="text-emerald-400"/><p className="mt-4 text-4xl font-semibold">50%</p><p className="mt-1 text-sm text-slate-400">Da receita líquida para o sócio</p></div>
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

        <section id="como-funciona" className="mx-auto max-w-[1600px] px-6 py-20">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[.18em] text-emerald-400">Divisão transparente</p>
            <h2 className="mt-3 text-3xl font-semibold sm:text-4xl">A tarifa é descontada. O líquido é dividido.</h2>
            <p className="mt-4 leading-relaxed text-slate-400">Primeiro são descontadas as tarifas do meio de pagamento. Sobre o valor líquido restante, a divisão é sempre 50% para o sócio, 20% para a reserva de bonificação e 30% para a operação Órbita.</p>
          </div>
          <div className="mt-9 grid gap-4 md:grid-cols-3">
            <article className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-6"><Wallet className="text-emerald-400" size={26}/><p className="mt-4 text-4xl font-semibold text-emerald-300">50%</p><h3 className="mt-2 font-semibold">Sócio</h3><p className="mt-2 text-sm text-slate-300">Sua comissão sobre a receita líquida dos clientes indicados.</p></article>
            <article className="rounded-2xl border border-white/10 bg-[#14232a] p-6"><Gift className="text-emerald-400" size={26}/><p className="mt-4 text-4xl font-semibold">20%</p><h3 className="mt-2 font-semibold">Reserva de bonificação</h3><p className="mt-2 text-sm text-slate-400">Fundo interno para a bonificação anual, distribuída conforme o ranking e os pesos do programa.</p></article>
            <article className="rounded-2xl border border-white/10 bg-[#14232a] p-6"><ShieldCheck className="text-emerald-400" size={26}/><p className="mt-4 text-4xl font-semibold">30%</p><h3 className="mt-2 font-semibold">Operação Órbita</h3><p className="mt-2 text-sm text-slate-400">Parcela destinada à operação, evolução e atendimento da plataforma.</p></article>
          </div>
          <div className="mt-10 rounded-3xl border border-emerald-300/20 bg-[#12232b] p-6 sm:p-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[.16em] text-emerald-300">Calculadora de ganhos</p>
              <h3 className="mt-2 text-2xl font-semibold sm:text-3xl">Quanto você pode receber indicando empresas?</h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">Faça uma simulação com a mensalidade média dos negócios que você indicar e a quantidade de clientes que imagina conquistar.</p>
            </div>
            <div className="mt-7 grid gap-5 sm:grid-cols-3">
              <label className="text-sm font-medium text-slate-200">Mensalidade média por cliente
                <div className="mt-2 flex items-center rounded-xl border border-white/15 bg-[#0d1b21] px-4 focus-within:border-emerald-400">
                  <span className="text-slate-400">R$</span>
                  <input aria-label="Mensalidade média por cliente" className="w-full min-w-0 bg-transparent px-3 py-3 text-lg font-semibold text-white outline-none" type="number" min="0" max="1000000" step="10" value={monthlyPrice} onChange={e=>setMonthlyPrice(e.target.value)}/>
                </div>
              </label>
              <label className="text-sm font-medium text-slate-200">Clientes ativos que você indicar
                <input aria-label="Quantidade de clientes indicados" className="mt-2 w-full rounded-xl border border-white/15 bg-[#0d1b21] px-4 py-3 text-lg font-semibold text-white outline-none focus:border-emerald-400" type="number" min="0" max="10000" step="1" value={customers} onChange={e=>setCustomers(e.target.value)}/>
              </label>
              <label className="text-sm font-medium text-slate-200">Sócios no exemplo
                <input aria-label="Quantidade de sócios considerados na simulação" className="mt-2 w-full rounded-xl border border-white/15 bg-[#0d1b21] px-4 py-3 text-lg font-semibold text-white outline-none focus:border-emerald-400" type="number" min="2" max="1000" step="1" value={partners} onChange={e=>setPartners(e.target.value)}/>
              </label>
            </div>
            <div className="mt-7 rounded-2xl border border-emerald-300/20 bg-emerald-400/10 p-5 sm:p-6">
              <p className="text-sm text-emerald-100">Sua estimativa de participação por mês</p>
              <p className="mt-2 text-4xl font-bold tracking-tight text-emerald-300 sm:text-5xl">{money(calculation.partner)}</p>
              <p className="mt-2 text-sm text-slate-300">Com {calculation.customers} {calculation.customers === 1 ? "cliente ativo indicado" : "clientes ativos indicados"}, pagando {money(calculation.monthlyPrice)} por mês.</p>
            </div>
            <div className="mt-5 rounded-2xl border border-white/10 bg-[#0d1b21] p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-200">Bonificação anual estimada</p>
                  <p className="mt-1 text-sm text-slate-400">Quanto poderia receber em 1º de dezembro, após 12 meses</p>
                </div>
                <span className="rounded-full bg-white/5 px-3 py-1 text-xs text-slate-400">{calculation.partners} sócios no ranking</span>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-400/25 bg-emerald-400/10 p-4">
                  <p className="text-sm text-emerald-200">Se ficar entre os melhores · peso 2</p>
                  <p className="mt-2 text-2xl font-bold text-emerald-300">{money(calculation.bestRankBonus)}</p>
                  <p className="mt-1 text-xs text-slate-400">Maior participação na reserva</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#14232a] p-4">
                  <p className="text-sm text-slate-300">Se ficar entre os últimos · peso 1</p>
                  <p className="mt-2 text-2xl font-bold text-white">{money(calculation.lastRankBonus)}</p>
                  <p className="mt-1 text-xs text-slate-400">Menor participação na reserva</p>
                </div>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-slate-500">Estimativa ilustrativa considerando que todos os {calculation.partners} sócios tenham a mesma quantidade de clientes e a mesma mensalidade. A reserva anual simulada é formada por 20% da receita líquida total desses sócios e distribuída por pesos: 2 para a metade superior do ranking e 1 para a metade inferior. A bonificação não inclui sua participação mensal de 50%, que é calculada separadamente, e não representa valor garantido.</p>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-slate-500">A simulação considera, apenas como referência, um custo de pagamento de 4%. O custo real varia conforme a forma de pagamento e as condições do provedor. No programa, a apuração depende de pagamentos confirmados, estornos, elegibilidade e fechamento financeiro anual.</p>
          </div>
        </section>

        <section className="border-y border-white/10 bg-[#12232b]">
          <div className="mx-auto grid max-w-[1600px] gap-12 px-6 py-20 lg:grid-cols-2">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[.18em] text-emerald-400">Reconhecimento anual</p>
              <h2 className="mt-3 text-3xl font-semibold sm:text-4xl">Quem gera mais resultado tem mais peso.</h2>
              <p className="mt-5 leading-relaxed text-slate-300">A reserva de 20% é destinada à bonificação anual dos sócios. O ranking considera o resultado dos clientes efetivamente pagantes indicados. A primeira metade do ranking recebe peso 2; a segunda metade recebe peso 1. A distribuição é proporcional aos pesos elegíveis e depende do fechamento anual, da conciliação financeira e do regulamento vigente.</p>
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

        <section className="mx-auto max-w-[1600px] px-6 py-20">
          <div className="rounded-3xl bg-gradient-to-r from-emerald-500 to-teal-400 p-8 text-slate-950 sm:flex sm:items-center sm:justify-between sm:p-12">
            <div><h2 className="text-3xl font-semibold">Cresça junto com a Órbita.</h2><p className="mt-2 max-w-xl text-sm text-slate-800">Indique empresas e receba 50% da receita líquida dos clientes que você trouxer para a plataforma.</p></div>
            <a href="/#/parceiros/cadastro" className="mt-6 inline-flex items-center gap-3 rounded-xl bg-slate-950 px-6 py-4 font-semibold text-white sm:mt-0">Quero ser sócio <ArrowRight size={18}/></a>
          </div>
        </section>
      </main>
      <footer className="border-t border-white/10 px-6 py-8 text-center text-xs text-slate-500">Órbita · Programa de Sócios · Condições sujeitas ao regulamento vigente para sócios.</footer>
    </div>
  );
}
