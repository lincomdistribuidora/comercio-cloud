import { useMemo, useState } from "react";
import { ArrowRight, BadgeCheck, TrendingUp, Gift, Handshake, Link2, ShieldCheck, Users } from "lucide-react";

const tiers = [
  { range: "1 a 9 clientes ativos", rate: 5 },
  { range: "10 a 14 clientes ativos", rate: 10 },
  { range: "15 a 19 clientes ativos", rate: 15 },
  { range: "20 ou mais clientes ativos", rate: 20 },
];

const money = value => Number(value || 0).toLocaleString("pt-BR", {
  style: "currency", currency: "BRL", maximumFractionDigits: 2,
});
function commissionRate(count) {
  if (count >= 20) return 20;
  if (count >= 15) return 15;
  if (count >= 10) return 10;
  return count > 0 ? 5 : 0;
}

export function PartnerLanding() {
  const [clients, setClients] = useState(20);
  const [netProfit, setNetProfit] = useState(80);
  const [months, setMonths] = useState(12);
  const rate = commissionRate(clients);
  const annualBonus = useMemo(
    () => Math.max(0, clients) * Math.max(0, netProfit) * Math.max(0, months) * 0.2,
    [clients, netProfit, months],
  );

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
              <h1 className="mt-7 max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">Indique negócios. <span className="text-emerald-400">Construa ganhos recorrentes.</span></h1>
              <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">Conecte empresas à gestão comercial da Órbita e acompanhe suas indicações em uma área exclusiva. Quanto maior sua carteira de clientes ativos, maior sua faixa de comissão.</p>
              <div className="mt-9 flex flex-wrap gap-3">
                <a href="/#/parceiros/cadastro" className="inline-flex items-center gap-3 rounded-xl bg-emerald-500 px-6 py-4 font-semibold text-slate-950 hover:bg-emerald-400">Quero ser parceiro <ArrowRight size={18}/></a>
                <button type="button" onClick={() => document.getElementById("comissoes")?.scrollIntoView({ behavior: "smooth" })} className="rounded-xl border border-white/20 px-6 py-4 font-semibold text-white hover:bg-white/5">Ver como funciona</button>
              </div>
              <p className="mt-4 text-xs text-slate-400">Cadastro individual: não é necessário criar empresa ou loja na Órbita.</p>
            </div>
            <div className="rounded-3xl border border-emerald-300/20 bg-[#14262e] p-6 shadow-2xl shadow-black/20 sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <div><p className="text-sm text-slate-400">Seu programa de indicações</p><h2 className="mt-1 text-xl font-semibold">Cresça junto com seus clientes</h2></div>
                <div className="rounded-2xl bg-emerald-400/10 p-3 text-emerald-300"><TrendingUp size={27}/></div>
              </div>
              <div className="mt-8 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#0d1b21] p-5"><Users className="text-emerald-400"/><p className="mt-4 text-3xl font-semibold">5%–20%</p><p className="mt-1 text-sm text-slate-400">Faixas de comissão</p></div>
                <div className="rounded-2xl bg-[#0d1b21] p-5"><Gift className="text-emerald-400"/><p className="mt-4 text-3xl font-semibold">+20%</p><p className="mt-1 text-sm text-slate-400">Bônus anual sobre lucro líquido elegível</p></div>
              </div>
              <ul className="mt-6 space-y-3 text-sm text-slate-300">
                <li className="flex gap-3"><BadgeCheck className="shrink-0 text-emerald-400"/> Link individual para suas indicações</li>
                <li className="flex gap-3"><BadgeCheck className="shrink-0 text-emerald-400"/> Acompanhamento de clientes ativos</li>
                <li className="flex gap-3"><BadgeCheck className="shrink-0 text-emerald-400"/> Área exclusiva para parceiros</li>
              </ul>
            </div>
          </div>
        </section>

        <section id="comissoes" className="mx-auto max-w-7xl px-6 py-20">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[.18em] text-emerald-400">Comissões progressivas</p>
            <h2 className="mt-3 text-3xl font-semibold sm:text-4xl">Sua carteira cresce. Sua faixa também.</h2>
            <p className="mt-4 text-slate-400">A faixa considera a quantidade de empresas indicadas que estejam ativas, conforme os critérios de elegibilidade do programa.</p>
          </div>
          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {tiers.map((tier, index) => (
              <article key={tier.rate} className={"rounded-2xl border p-6 " + (index === 3 ? "border-emerald-400/60 bg-emerald-400/10" : "border-white/10 bg-[#14232a]")}>
                <p className="text-sm text-slate-400">{tier.range}</p>
                <p className="mt-4 text-5xl font-semibold text-emerald-400">{tier.rate}%</p>
                <p className="mt-3 text-sm text-slate-300">{index === 3 ? "Faixa máxima do programa" : "Percentual da faixa de comissão"}</p>
              </article>
            ))}
          </div>
          <p className="mt-4 text-xs text-slate-500">A base de cálculo, os eventos de pagamento, estornos e demais condições serão definidos no contrato de parceria. São considerados valores elegíveis efetivamente recebidos.</p>
        </section>

        <section className="border-y border-white/10 bg-[#12232b]">
          <div className="mx-auto grid max-w-7xl gap-12 px-6 py-20 lg:grid-cols-2">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[.18em] text-emerald-400">Reconhecimento anual</p>
              <h2 className="mt-3 text-3xl font-semibold sm:text-4xl">Um bônus adicional por resultado.</h2>
              <p className="mt-5 leading-relaxed text-slate-300">Além das comissões do programa, o parceiro poderá receber um bônus anual equivalente a 20% do lucro líquido efetivamente gerado pelas empresas indicadas, observado o ciclo de 12 meses, os contratos, a permanência dos clientes e os pagamentos realizados.</p>
              <div className="mt-6 flex gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-5"><ShieldCheck className="shrink-0 text-emerald-400"/><p className="text-sm text-slate-300">A apuração considera o resultado líquido real e as regras contratuais. A simulação ao lado é ilustrativa e não representa promessa de pagamento ou saldo disponível.</p></div>
            </div>
            <div className="rounded-3xl border border-white/10 bg-[#0c1a20] p-6 sm:p-8">
              <h3 className="text-xl font-semibold">Simule o bônus anual</h3>
              <p className="mt-2 text-sm text-slate-400">Ajuste os valores para visualizar um cenário hipotético.</p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <label className="text-sm text-slate-300">Clientes ativos indicados<input className="mt-2 w-full rounded-xl border border-white/15 bg-[#14262e] px-3 py-3 text-white" type="number" min="0" max="10000" value={clients} onChange={e=>setClients(Math.max(0,Number(e.target.value)||0))}/></label>
                <label className="text-sm text-slate-300">Lucro líquido mensal por cliente (R$)<input className="mt-2 w-full rounded-xl border border-white/15 bg-[#14262e] px-3 py-3 text-white" type="number" min="0" step="0.01" value={netProfit} onChange={e=>setNetProfit(Math.max(0,Number(e.target.value)||0))}/></label>
                <label className="text-sm text-slate-300">Meses elegíveis<input className="mt-2 w-full rounded-xl border border-white/15 bg-[#14262e] px-3 py-3 text-white" type="number" min="0" max="12" value={months} onChange={e=>setMonths(Math.min(12,Math.max(0,Number(e.target.value)||0)))}/></label>
                <div className="rounded-xl border border-white/10 bg-[#14262e] p-4"><p className="text-xs text-slate-400">Faixa de comissão atual</p><p className="mt-1 text-2xl font-semibold text-emerald-400">{rate}%</p></div>
              </div>
              <div className="mt-5 rounded-2xl bg-emerald-400/10 p-5">
                <p className="text-sm text-emerald-200">Bônus anual estimado (20% do lucro líquido acumulado)</p>
                <p className="mt-2 text-4xl font-semibold text-emerald-300">{money(annualBonus)}</p>
                <p className="mt-2 text-xs text-slate-400">Cálculo ilustrativo: clientes × lucro líquido mensal × meses × 20%.</p>
              </div>
              <p className="mt-4 text-xs text-slate-500">Exemplo original: 20 clientes × R$ 80 de lucro líquido × 12 meses = R$ 19.200; bônus de 20% = R$ 3.840.</p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-20">
          <div className="grid gap-6 md:grid-cols-3">
            {[
              {icon: Link2, title:"1. Faça seu cadastro", body:"Crie sua conta de parceiro com seus dados pessoais e de contato. Não precisa abrir uma loja."},
              {icon: Users, title:"2. Indique empresas", body:"Compartilhe seu link individual com empresas que possam aproveitar a plataforma Órbita."},
              {icon: TrendingUp, title:"3. Acompanhe resultados", body:"Consulte clientes indicados, situação das contas e evolução das suas comissões na área do parceiro."},
            ].map(item => <article key={item.title} className="rounded-2xl border border-white/10 bg-[#14232a] p-6"><item.icon className="text-emerald-400" size={25}/><h3 className="mt-5 text-lg font-semibold">{item.title}</h3><p className="mt-2 text-sm leading-relaxed text-slate-400">{item.body}</p></article>)}
          </div>
          <div className="mt-12 rounded-3xl bg-gradient-to-r from-emerald-500 to-teal-400 p-8 text-slate-950 sm:flex sm:items-center sm:justify-between sm:p-12">
            <div><h2 className="text-3xl font-semibold">Vamos crescer juntos?</h2><p className="mt-2 max-w-xl text-sm text-slate-800">Comece seu cadastro e conheça sua área exclusiva de parceiro.</p></div>
            <a href="/#/parceiros/cadastro" className="mt-6 inline-flex items-center gap-3 rounded-xl bg-slate-950 px-6 py-4 font-semibold text-white sm:mt-0">Quero ser parceiro <ArrowRight size={18}/></a>
          </div>
        </section>
      </main>
      <footer className="border-t border-white/10 px-6 py-8 text-center text-xs text-slate-500">Órbita · Programa de Parceiros · Condições sujeitas ao contrato de parceria.</footer>
    </div>
  );
}
