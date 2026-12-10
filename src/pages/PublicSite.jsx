import { useEffect, useState } from "react";
import {
  Package, Users, Wallet, Building2, ArrowRight, Check,
  Store, BarChart3, ShieldCheck, ClipboardList, Smartphone, Github,
} from "lucide-react";
import DemoAccess from "./DemoAccess";
import Auth from "./Auth";
import { Signup } from "./Signup";
import { isFirebase } from "../infrastructure/firebase";
import { InstallAppButton } from "../components/InstallAppButton";
import { AppVersion } from "../components/AppVersion";
import { PublicIndustryDiscovery } from "../components/PublicIndustryDiscovery";
import { PublicSponsorCarousel } from "../components/PublicSponsorCarousel";
import { LanguageSelector } from "../components/LanguageSelector";

/** Rotas públicas em hash, compatíveis com hospedagem estática e recarga direta. */
const currentRoute = () =>
  window.location.hash.replace(/^#\/?/, "") ||
  window.location.pathname.replace(/^\/|\/$/g, "") ||
  "home";

/** Site institucional da Órbita: apresenta a plataforma, seus recursos e caminhos de conversão. */
export function PublicSite() {
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => {
    const update = () => setRoute(currentRoute());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const employeeRoute = /^[a-z0-9-]+\/[a-z0-9-]+\/login$/.test(route);
  const form =
    employeeRoute && !isFirebase ? (
      <DemoAccess key={route} storeLoginPath={"/" + route} />
    ) : route === "login" ? (
      isFirebase ? <Auth /> : <DemoAccess />
    ) : route === "admin-setup" && !isFirebase ? (
      <DemoAccess mode="setup" />
    ) : route === "register" ? (
      isFirebase ? <Auth initialRegister /> : <Signup />
    ) : null;

  const authOwnsLayout = isFirebase && (route === "login" || route === "register");

  const features = [
    { icon: Package, title: "Produtos e estoque", description: "Organize seu catálogo, acompanhe quantidades e registre movimentações com mais controle." },
    { icon: Wallet, title: "Vendas e financeiro", description: "Acompanhe vendas, recebimentos, despesas e a movimentação financeira do estabelecimento." },
    { icon: Users, title: "Equipe e permissões", description: "Cadastre colaboradores e defina o que cada pessoa pode acessar e realizar." },
    { icon: Building2, title: "Empresas e unidades", description: "Gerencie estabelecimentos e filiais respeitando a realidade de cada operação." },
    { icon: ClipboardList, title: "Cardápios e presença digital", description: "Organize cardápios e informações públicas para aproximar sua empresa dos clientes." },
    { icon: BarChart3, title: "Indicadores e relatórios", description: "Tenha uma visão mais clara da operação para acompanhar resultados e tomar decisões." },
  ];

  return (
    <div className="min-h-screen overflow-x-clip bg-[#081321] text-slate-100">
      {!authOwnsLayout && (
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#081321]/90 backdrop-blur-xl">
        <nav className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <a href="#/home" className="flex items-center gap-3 text-xl font-bold tracking-tight">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-cyan-300 to-blue-600 text-[#071321] shadow-lg shadow-cyan-500/20">◉</span>
            <span>Órbita <span className="font-medium text-cyan-300">Comércio Cloud</span></span>
          </a>
          <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
            <LanguageSelector compact />
            <a className="hidden text-slate-300 transition hover:text-white lg:inline" href="#recursos">Recursos</a>
            <a className="hidden text-slate-300 transition hover:text-white lg:inline" href="#segmentos">Para seu segmento</a>
            <a className="hidden text-slate-300 transition hover:text-white lg:inline" href="#planos">Planos</a>
            <a className="hidden text-slate-300 transition hover:text-white lg:inline" href="#/atualizacoes">Atualizações</a>
            {isFirebase && <a className="rounded-lg px-2 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-300/10 hover:text-emerald-100 sm:text-sm" href="#/parceiros/cadastro">Seja sócio</a>}
            <a className="hidden text-slate-300 transition hover:text-white lg:inline" href="#ecossistema">Ecossistema</a>
            <a className="hidden text-slate-300 transition hover:text-white lg:inline" href="#sugestoes">Sugestões</a>
            {isFirebase && <a className="hidden rounded-xl border border-cyan-300/25 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-200/10 xl:inline-flex" href="/#/patrocinador">Patrocine a Órbita</a>}
            <a className="rounded-xl bg-cyan-300 px-3 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-200 sm:px-4 sm:py-2.5 sm:text-sm" href="#/login">Entrar como cliente Órbita</a>
          </div>
        </nav>
      </header>
      )}

      {form || (
        <main className="pt-[136px] sm:pt-24">
          <section className="relative isolate">
            <div className="pointer-events-none absolute -right-40 -top-24 -z-10 h-[34rem] w-[34rem] rounded-full bg-blue-600/20 blur-3xl" />
            <div className="pointer-events-none absolute -left-40 top-40 -z-10 h-96 w-96 rounded-full bg-cyan-400/10 blur-3xl" />
            <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 py-20 sm:px-8 lg:grid-cols-[1.05fr_.95fr] lg:py-28">
              <div>
                <p className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-4 py-2 text-xs font-bold uppercase tracking-[.18em] text-cyan-200">
                  <span className="h-2 w-2 rounded-full bg-cyan-300" /> Gestão que acompanha seu negócio
                </p>
                <h1 className="mt-7 max-w-3xl text-4xl font-bold leading-[1.08] tracking-tight sm:text-6xl">
                  Seu comércio merece uma gestão que <span className="bg-gradient-to-r from-cyan-200 to-blue-400 bg-clip-text text-transparent">acompanha seu ritmo.</span>
                </h1>
                <p className="mt-7 max-w-2xl text-lg leading-relaxed text-slate-300">
                  Organize produtos, estoque, vendas, financeiro e equipe em uma plataforma feita para simplificar a rotina de quem empreende.
                </p>
                <div className="mt-9 flex flex-wrap gap-3">
                  <a href="#/register" className="inline-flex items-center gap-3 rounded-xl bg-cyan-300 px-6 py-3.5 font-bold text-slate-950 shadow-xl shadow-cyan-500/20 transition hover:-translate-y-0.5 hover:bg-cyan-200">
                    Começar agora <ArrowRight size={18}/>
                  </a>
                  <a href="#recursos" className="rounded-xl border border-white/15 px-6 py-3.5 font-semibold text-white transition hover:bg-white/5">Conhecer a plataforma</a>
                  <InstallAppButton />
                </div>
                <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-400">
                  {["Para diferentes tipos de comércio", "Acesso online", "Gestão em um só lugar"].map(x => <span key={x} className="inline-flex items-center gap-2"><Check size={16} className="text-cyan-300"/>{x}</span>)}
                </div>
                <p className="mt-4 max-w-xl text-xs leading-relaxed text-slate-500">A Órbita pode ser adicionada à tela inicial no iPhone e Android e instalada como aplicativo no Windows e Linux por navegadores compatíveis (Chrome, Edge e outros).</p>
              </div>

              <div className="relative">
                <div className="absolute -inset-5 rounded-[2rem] bg-gradient-to-br from-cyan-400/20 via-blue-500/10 to-orange-400/10 blur-2xl"/>
                <div className="relative rounded-[2rem] border border-white/10 bg-[#101f31]/95 p-5 shadow-2xl shadow-black/40 sm:p-7">
                  <div className="flex items-center justify-between border-b border-white/10 pb-5">
                    <div><p className="text-sm font-semibold">Visão do seu comércio</p><p className="mt-1 text-xs text-slate-400">Tudo conectado à sua operação</p></div>
                    <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">Painel de gestão</span>
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    {[["Produtos","Catálogo organizado",Package],["Estoque","Movimentações",Store],["Financeiro","Entradas e saídas",Wallet],["Equipe","Acessos e funções",Users]].map(([title,sub,Icon]) => <div key={title} className="rounded-2xl border border-white/10 bg-white/[.035] p-4"><Icon className="text-cyan-300" size={22}/><p className="mt-5 font-semibold">{title}</p><p className="mt-1 text-xs text-slate-400">{sub}</p></div>)}
                  </div>
                  <div className="mt-4 rounded-2xl border border-cyan-300/20 bg-cyan-300/[.07] p-4">
                    <div className="flex items-center gap-3"><BarChart3 className="text-cyan-200"/><div><p className="text-sm font-semibold">Mais clareza para decidir</p><p className="mt-1 text-xs text-slate-400">Acompanhe os dados importantes da sua empresa.</p></div></div>
                  </div>
                  <p className="mt-5 text-center text-[11px] text-slate-500">Imagem ilustrativa da experiência da plataforma</p>
                </div>
              </div>
            </div>
          </section>

          <section id="recursos" className="scroll-mt-24 border-y border-white/10 bg-[#0d1b2a]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
              <div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Uma plataforma, várias possibilidades</p><h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">O que você precisa para cuidar melhor do seu comércio.</h2><p className="mt-4 leading-relaxed text-slate-400">Ferramentas integradas para organizar o dia a dia, acompanhar a operação e crescer com mais controle.</p></div>
              <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {features.map(({icon:Icon,title,description}) => <article key={title} className="rounded-2xl border border-white/10 bg-white/[.035] p-6 transition hover:-translate-y-1 hover:border-cyan-300/30 hover:bg-white/[.055]"><div className="grid h-11 w-11 place-items-center rounded-xl bg-cyan-300/10 text-cyan-200"><Icon size={22}/></div><h3 className="mt-5 text-lg font-semibold">{title}</h3><p className="mt-2 text-sm leading-relaxed text-slate-400">{description}</p></article>)}
              </div>
            </div>
          </section>

          <PublicIndustryDiscovery />

          <section className="border-y border-white/10 bg-gradient-to-r from-[#10263a] via-[#102033] to-[#17233a]">
            <div className="mx-auto grid max-w-7xl gap-8 px-5 py-14 sm:px-8 md:grid-cols-[1fr_auto] md:items-center">
              <div><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Aplicação no dia a dia</p><h2 className="mt-3 text-2xl font-bold">Tecnologia construída a partir de necessidades reais de comércio.</h2><p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300">A Lincom Distribuidora é uma das operações que utiliza a Órbita. Uma referência prática de como a plataforma pode apoiar a rotina de uma empresa comercial.</p></div>
              <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/10 p-4"><ShieldCheck className="text-cyan-200" size={28}/><span className="text-sm font-semibold">Experiência aplicada em negócio real</span></div>
            </div>
          </section>

          {isFirebase && <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8"><div className="rounded-3xl border border-cyan-300/20 bg-cyan-300/[.07] p-8 sm:p-10"><div className="grid gap-8 md:grid-cols-[1fr_auto] md:items-center"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Programa de sócios</p><h2 className="mt-3 text-3xl font-bold">Indique a Órbita e receba 50% da receita líquida.</h2><p className="mt-3 max-w-2xl text-slate-300">Conhece comerciantes que precisam organizar melhor seus negócios? Participe do programa de sócios e acompanhe suas indicações.</p></div><a href="/#/parceiros" className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-200/30 px-5 py-3 font-semibold text-cyan-100 hover:bg-cyan-200/10">Quero ser sócio <ArrowRight size={17}/></a></div></div></section>}


          <section id="ecossistema" className="scroll-mt-24 border-y border-white/10 bg-[#081523]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
              <div className="max-w-3xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Faça parte da Órbita</p><h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Um ecossistema para usar, recomendar e construir.</h2><p className="mt-4 leading-relaxed text-slate-400">Escolha como quer se relacionar com a Órbita: como cliente, sócio comercial ou pessoa interessada em aprender e contribuir com tecnologia.</p></div>
              <div className="mt-10 grid gap-5 lg:grid-cols-3">
                <article className="flex flex-col rounded-2xl border border-cyan-300/20 bg-[#102236] p-6"><div className="grid h-11 w-11 place-items-center rounded-xl bg-cyan-300/10 text-cyan-200"><Store size={22}/></div><h3 className="mt-5 text-xl font-semibold">Usar a Órbita</h3><p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">Conheça os módulos, monte uma proposta para seu segmento e organize a operação do seu negócio.</p><a href="#planos" className="mt-5 inline-flex items-center gap-2 font-semibold text-cyan-200 hover:text-white">Ver planos e módulos <ArrowRight size={16}/></a></article>
                <article className="flex flex-col rounded-2xl border border-emerald-300/20 bg-[#102236] p-6"><div className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-300/10 text-emerald-200"><Users size={22}/></div><h3 className="mt-5 text-xl font-semibold">Indicar negócios</h3><p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">Torne-se sócio da Órbita, apresente a plataforma a empresas e acompanhe suas indicações.</p><a href="/#/parceiros/cadastro" className="mt-5 inline-flex items-center gap-2 font-semibold text-emerald-200 hover:text-white">Conhecer o programa de sócios <ArrowRight size={16}/></a></article>
                <article className="flex flex-col rounded-2xl border border-violet-300/20 bg-[#102236] p-6"><div className="grid h-11 w-11 place-items-center rounded-xl bg-violet-300/10 text-violet-200"><Github size={22}/></div><h3 className="mt-5 text-xl font-semibold">Aprender e contribuir</h3><p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">Acompanhe o desenvolvimento e conheça as entregas. O caminho de contribuição para desenvolvedores está sendo construído.</p><div className="mt-5 flex flex-wrap gap-4"><a href="/#/atualizacoes" className="inline-flex items-center gap-2 font-semibold text-violet-200 hover:text-white">Ver atualizações <ArrowRight size={16}/></a><a href="https://wa.me/5527988792730?text=Ol%C3%A1%2C%20quero%20conversar%20sobre%20aprender%20e%20contribuir%20com%20o%20desenvolvimento%20da%20%C3%93rbita." target="_blank" rel="noreferrer" className="text-sm text-slate-300 underline underline-offset-4 hover:text-white">Conversar sobre desenvolvimento</a></div></article>
              </div>
            </div>
          </section>

          <section id="planos" className="scroll-mt-24 bg-[#0d1b2a]">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
              <p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Soluções e investimento</p>
              <h2 className="mt-4 text-3xl font-bold">Uma plataforma que se adapta ao tamanho e à realidade do seu negócio.</h2>
              <p className="mt-3 max-w-3xl leading-relaxed text-slate-400">A Órbita foi pensada para pequenas e médias empresas e também pode atender operações maiores. Em vez de obrigar você a contratar um pacote fechado, montamos uma proposta conforme sua operação, os módulos escolhidos, a quantidade de empresas e usuários e os recursos que realmente serão utilizados.</p>
              <div className="mt-9 grid gap-5 lg:grid-cols-2">
                <article className="rounded-3xl border border-cyan-300/20 bg-[#132333] p-6 sm:p-8">
                  <h3 className="text-xl font-semibold text-white">Mensalidade do serviço Órbita</h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">O valor mensal será personalizado após entendermos as necessidades do seu negócio. Você escolhe os módulos e funcionalidades que fazem sentido para sua operação e não precisa pagar por recursos que não utiliza.</p>
                  <ul className="mt-5 space-y-3 text-sm text-slate-300">
                    <li className="flex gap-2"><Check className="shrink-0 text-cyan-300" size={17}/> Contratação conforme os módulos e recursos selecionados.</li>
                    <li className="flex gap-2"><Check className="shrink-0 text-cyan-300" size={17}/> Configuração de acordo com o porte e a necessidade da empresa.</li>
                    <li className="flex gap-2"><Check className="shrink-0 text-cyan-300" size={17}/> Possibilidade de ampliar ou ajustar a estrutura conforme o negócio evolui.</li>
                  </ul>
                </article>
                <article className="rounded-3xl border border-white/10 bg-[#132333] p-6 sm:p-8">
                  <h3 className="text-xl font-semibold text-white">Consumo de tecnologias e serviços externos</h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">Os custos variáveis das tecnologias utilizadas na operação — como Firebase, APIs, Mercado Pago e demais provedores integrados — serão apurados conforme o uso real da sua conta e apresentados de forma discriminada.</p>
                  <ul className="mt-5 space-y-3 text-sm text-slate-300">
                    <li className="flex gap-2"><Check className="shrink-0 text-cyan-300" size={17}/> Demonstrativo dos serviços utilizados e respectivos custos.</li>
                    <li className="flex gap-2"><Check className="shrink-0 text-cyan-300" size={17}/> Consumo vinculado à sua própria conta e à utilização da sua empresa.</li>
                    <li className="flex gap-2"><Check className="shrink-0 text-cyan-300" size={17}/> Valor de consumo apresentado junto à cobrança mensal do serviço.</li>
                    <li className="flex gap-2"><Check className="shrink-0 text-cyan-300" size={17}/> Saldo mínimo configurável, com avisos e bloqueio automático ao atingir o limite definido, conforme as condições contratadas.</li>
                  </ul>
                </article>
              </div>
              <p className="mt-6 max-w-4xl text-sm leading-relaxed text-slate-400">Nosso compromisso é manter a cobrança justa e transparente: a mensalidade remunera o serviço e a estrutura contratada da Órbita; o consumo de terceiros acompanha o uso efetivo das ferramentas habilitadas. Antes da contratação, você recebe a composição da proposta, os critérios de medição, o limite mínimo de saldo e as regras de aviso, cobrança e bloqueio.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="https://wa.me/5527988792730?text=Ol%C3%A1%21%20Vim%20pelo%20site%20da%20%C3%93rbita%20e%20gostaria%20de%20falar%20com%20um%20especialista%20sobre%20uma%20proposta%20personalizada." target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-300 px-6 py-3.5 font-bold text-slate-950 transition hover:bg-cyan-200">Falar com um especialista <ArrowRight size={18}/></a>
                <a href="#/register" className="inline-flex items-center justify-center rounded-xl border border-white/15 px-6 py-3.5 font-semibold text-white hover:bg-white/5">Criar minha conta</a>
              </div>
            </div>
          </section>

          <PublicSponsorCarousel />

          <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8"><div className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#12283b] to-[#101a2a] p-8 text-center sm:p-12"><Smartphone className="mx-auto text-cyan-200" size={30}/><h2 className="mt-4 text-3xl font-bold">Dê o próximo passo na gestão do seu comércio.</h2><p className="mx-auto mt-3 max-w-xl text-slate-400">Crie sua conta e conheça a Órbita na prática.</p><a href="#/register" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-6 py-3.5 font-bold text-slate-950 hover:bg-cyan-200">Começar agora <ArrowRight size={18}/></a></div></section>
        </main>
      )}

      {!authOwnsLayout && (
      <footer className="border-t border-white/10 bg-[#060e18]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-5 py-8 text-sm sm:px-8">
          <div><p className="font-bold">Órbita <span className="font-medium text-cyan-300">Comércio Cloud</span></p><p className="mt-2 text-xs text-slate-500">Tecnologia para negócios em movimento.</p><p className="mt-1 text-xs text-slate-500"><AppVersion /></p></div>
          <div className="flex flex-wrap gap-5 text-slate-400"><a href="#recursos" className="hover:text-white">Recursos</a><a href="#ecossistema" className="hover:text-white">Ecossistema</a><a href="#planos" className="hover:text-white">Planos</a><a href="#/atualizacoes" className="hover:text-white">Atualizações</a><a href="#/login" className="hover:text-white">Entrar</a><a href="#/register" className="hover:text-white">Criar conta</a></div>
          <div className="text-xs text-slate-500"><p>Desenvolvido por Yuri Takeo Miyazaki.</p><a className="mt-1 inline-block underline" href="https://wa.me/5527988792730" target="_blank" rel="noreferrer">Fale com a Órbita</a></div>
        </div>
      </footer>
      )}
    </div>
  );
}
