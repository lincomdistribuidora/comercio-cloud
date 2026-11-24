import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { httpsCallable } from "firebase/functions";
import { ArrowLeft, BadgeCheck, Copy, HeartHandshake, QrCode, ShieldCheck } from "lucide-react";
import { firebase } from "../infrastructure/firebase";

const sponsorships = [
  { amountCents: 10000, amount: 100, label: "Patrocínio Órbita", description: "Uma contribuição para apoiar a evolução e a presença da Órbita." },
  { amountCents: 100000, amount: 1000, label: "Cota de patrocínio", description: "Uma cota de apoio para empresas que desejam fortalecer o projeto." },
  { amountCents: 200000, amount: 2000, label: "Cota de patrocínio", description: "Uma contribuição ampliada para apoiar o desenvolvimento da plataforma." },
  { amountCents: 300000, amount: 3000, label: "Cota de patrocínio", description: "A cota de maior valor para apoiar a expansão da Órbita." },
];
const money = value => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });
const createPix = httpsCallable(firebase.functions, "createSponsorPix");
const readStatus = httpsCallable(firebase.functions, "getSponsorPaymentStatus");
const readPaymentConfig = httpsCallable(firebase.functions, "getSponsorPaymentConfig");
const savePaymentEnvironment = httpsCallable(firebase.functions, "setSponsorPaymentEnvironment");

export function SponsorPage() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [payment, setPayment] = useState(null);
  const [setupGuide, setSetupGuide] = useState(false);
  const [paymentConfig, setPaymentConfig] = useState({ environment: null, canManage: false, loading: true });

  useEffect(() => onAuthStateChanged(firebase.auth, value => {
    setUser(value);
    setAuthReady(true);
  }), []);

  useEffect(() => {
    if (!user) { setPaymentConfig({ environment: null, canManage: false, loading: false }); return; }
    let active = true;
    readPaymentConfig().then(result => {
      if (active) setPaymentConfig({ ...result.data, loading: false });
    }).catch(() => {
      if (active) setPaymentConfig({ environment: null, canManage: false, loading: false });
    });
    return () => { active = false; };
  }, [user]);

  async function changePaymentEnvironment(environment) {
    if (environment === "production" && !window.confirm("ATENÇÃO: o ambiente de PRODUÇÃO pode gerar cobranças reais no Mercado Pago. Confirma ativar a produção?")) return;
    if (environment === "test" && !window.confirm("Alterar para TESTES? Novos pagamentos usarão somente o Access Token e o segredo de webhook cadastrados para testes. Pagamentos já criados continuam vinculados ao ambiente original.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await savePaymentEnvironment({ environment });
      setPaymentConfig(current => ({ ...current, environment: result.data.environment }));
      setPayment(null);
      setNotice(environment === "production" ? "Produção ativada. Novos Pix poderão gerar cobranças reais." : "Ambiente de testes ativado. Novos Pix usarão as credenciais separadas de testes.");
    } catch (e) { setError(e.message || "Não foi possível alterar o ambiente."); }
    finally { setBusy(false); }
  }

  async function generatePix(amountCents) {
    setBusy(true); setError(""); setNotice(""); setPayment(null);
    try {
      const result = await createPix({ amountCents });
      setPayment(result.data);
      setNotice("QR Code gerado pelo Mercado Pago. Faça o pagamento no aplicativo do banco e aguarde a confirmação automática.");
    } catch (e) {
      setError(e.message || "Não foi possível gerar o Pix.");
      setSetupGuide(true);
    } finally { setBusy(false); }
  }

  async function checkPayment() {
    if (!payment?.paymentId) return;
    setBusy(true); setError("");
    try {
      const result = await readStatus({ paymentId: payment.paymentId });
      setPayment(current => ({ ...current, ...result.data }));
      setNotice(result.data.status === "approved"
        ? "Pagamento confirmado pelo Mercado Pago. A Órbita recebeu a confirmação da transação."
        : "Ainda aguardando a confirmação do Mercado Pago. Não faça outro pagamento; tente consultar novamente em instantes.");
    } catch (e) { setError(e.message || "Não foi possível consultar o pagamento."); }
    finally { setBusy(false); }
  }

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

      <main className="mx-auto max-w-6xl space-y-10 px-5 py-12 sm:px-8 sm:py-16">
        <section className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-300/10 px-4 py-2 text-xs font-semibold uppercase tracking-[.16em] text-cyan-200"><HeartHandshake size={16}/> Patrocínio Órbita</span>
          <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl">Apoie o crescimento da Órbita.</h1>
          <p className="mt-5 text-lg leading-relaxed text-slate-300">Escolha uma cota e gere seu QR Code Pix diretamente pelo Mercado Pago. O pagamento só será reconhecido após confirmação do provedor.</p>
        </section>

        {!authReady ? <p role="status" className="text-center text-slate-300">Verificando sua conta…</p> : !user ? (
          <section className="mx-auto max-w-2xl rounded-2xl border border-amber-300/30 bg-amber-300/10 p-6 text-center">
            <h2 className="text-xl font-semibold">Entre na sua conta para patrocinar</h2>
            <p className="mt-2 text-sm text-slate-300">O pagamento será associado à sua conta Órbita para registro e conciliação.</p>
            <a href="/#/app" className="mt-5 inline-flex rounded-xl bg-cyan-300 px-5 py-3 font-bold text-slate-950">Entrar na Órbita</a>
          </section>
        ) : <>
          <section aria-label="Ambiente do Mercado Pago" className={`rounded-2xl border p-5 sm:p-6 ${paymentConfig.environment === "production" ? "border-amber-300/40 bg-amber-300/[.08]" : "border-cyan-300/25 bg-cyan-300/[.06]"}`}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-100">Ambiente de pagamentos Mercado Pago</p>
                <p className="mt-1 text-sm text-slate-300">{paymentConfig.loading ? "Consultando configuração segura do servidor…" : !paymentConfig.environment ? "Não foi possível consultar o ambiente. A geração de Pix ficará bloqueada até a configuração responder." : paymentConfig.environment === "production" ? "Produção: pagamentos podem movimentar dinheiro real." : "Testes: utiliza as credenciais separadas cadastradas para testes."}</p>
                <p className="mt-1 text-xs text-slate-400">{paymentConfig.canManage ? "Somente a administração da Órbita pode alterar esta configuração." : "O ambiente é definido pela administração da Órbita."}</p>
              </div>
              {paymentConfig.canManage ? <label className="flex min-w-48 flex-col gap-1 text-sm font-semibold text-slate-200">Ambiente ativo
                <select aria-label="Ambiente do Mercado Pago" disabled={busy || paymentConfig.loading} value={paymentConfig.environment} onChange={event => changePaymentEnvironment(event.target.value)} className="min-h-11 rounded-lg border border-white/20 bg-[#081321] px-3 py-2 text-white">
                  <option value="test">Testes (credencial de teste)</option><option value="production">Produção (credencial de produção)</option>
                </select>
              </label> : <span className="rounded-lg border border-white/15 px-4 py-3 text-sm font-bold">{paymentConfig.environment === "production" ? "PRODUÇÃO" : paymentConfig.environment === "test" ? "TESTES" : "INDISPONÍVEL"}</span>}
            </div>
          </section>

          <section aria-labelledby="sponsorship-options">
            <div className="mb-6 text-center"><h2 id="sponsorship-options" className="text-2xl font-semibold">Cotas de patrocínio</h2><p className="mt-2 text-sm text-slate-400">Pagamento único via Pix, processado pelo Mercado Pago.</p></div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {sponsorships.map((item, index) => <article key={item.amountCents} className={`flex flex-col rounded-2xl border p-6 ${index === 3 ? "border-cyan-300/50 bg-cyan-300/[.08]" : "border-white/10 bg-[#102033]"}`}>
                <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold text-cyan-200">{item.label}</span>{index === 3 && <BadgeCheck size={19} className="text-cyan-200" aria-label="Maior cota"/>}</div>
                <p className="mt-5 text-3xl font-bold tracking-tight">{money(item.amount)}</p>
                <p className="mt-3 min-h-16 flex-1 text-sm leading-relaxed text-slate-400">{item.description}</p>
                <button type="button" disabled={busy || paymentConfig.loading || !paymentConfig.environment} onClick={() => generatePix(item.amountCents)} className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-cyan-300 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-cyan-200 disabled:opacity-50"><QrCode size={16}/> Gerar QR Code Pix</button>
              </article>)}
            </div>
          </section>

          <section className="rounded-2xl border border-amber-300/25 bg-amber-300/[.06] p-6 sm:p-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-2xl"><div className="flex items-center gap-2 text-amber-200"><ShieldCheck size={19}/><h2 className="font-semibold">Teste de pagamento real</h2></div>
                <p className="mt-3 text-3xl font-bold">R$ 1,00</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">Transação de baixo valor para validar a integração de ponta a ponta. O valor será efetivamente cobrado e recebido pela conta Mercado Pago da Órbita. Não é uma cota pública de patrocínio.</p>
              </div>
              <button type="button" disabled={busy || paymentConfig.loading || !paymentConfig.environment} onClick={() => generatePix(100)} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-200/40 bg-amber-200 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-100 disabled:opacity-50"><QrCode size={16}/> Gerar Pix de R$ 1,00</button>
            </div>
          </section>
        </>}

        {busy && <p role="status" className="rounded-xl border border-white/10 p-4 text-sm text-slate-300">Processando solicitação…</p>}
        {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-100">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-sm text-emerald-100">{notice}</p>}

        {payment && <section className="mx-auto max-w-2xl rounded-2xl border border-cyan-300/30 bg-[#102033] p-6 text-center sm:p-8">
          <h2 className="text-2xl font-semibold">Pague com Pix</h2>
          <p className="mt-2 text-slate-300">Valor: <b>{money((payment.amountCents || 0) / 100)}</b></p>
          {payment.status === "approved" ? <p className="mt-5 rounded-xl bg-emerald-400/10 p-4 font-semibold text-emerald-200">Pagamento confirmado pelo Mercado Pago.</p> : <>
            {payment.qrCodeBase64 && <img className="mx-auto mt-5 h-64 w-64 rounded-xl bg-white p-3" src={`data:image/png;base64,${payment.qrCodeBase64}`} alt="QR Code Pix gerado pelo Mercado Pago"/>}
            <p className="mt-4 text-sm text-slate-300">Abra o aplicativo do banco de sua preferência, escolha pagar com Pix e leia o QR Code.</p>
            {payment.qrCode && <div className="mt-5 break-all rounded-xl bg-black/25 p-4 text-left text-xs text-slate-200"><p className="mb-2 font-semibold">Pix copia e cola</p>{payment.qrCode}<button type="button" onClick={() => navigator.clipboard?.writeText(payment.qrCode)} className="mt-3 inline-flex items-center gap-2 font-semibold text-cyan-200"><Copy size={15}/> Copiar código Pix</button></div>}
            <button type="button" disabled={busy} onClick={checkPayment} className="mt-5 rounded-xl border border-cyan-200/30 px-5 py-3 text-sm font-semibold text-cyan-100 disabled:opacity-50">Já paguei — consultar confirmação</button>
          </>}
          {payment.ticketUrl && <p className="mt-4"><a className="text-sm text-cyan-200 underline" href={payment.ticketUrl} target="_blank" rel="noreferrer">Abrir pagamento no Mercado Pago</a></p>}
          <p className="mt-4 text-xs text-slate-500">Ambiente: {payment.environment === "production" ? "Produção" : "Testes"} · Referência Órbita: {payment.paymentId} · Status: {payment.status}</p>
        </section>}

        <section className="rounded-2xl border border-white/10 bg-[#0d1b2a] p-6 sm:p-8">
          <button type="button" className="flex w-full items-center justify-between gap-3 text-left font-semibold" onClick={() => setSetupGuide(value => !value)} aria-expanded={setupGuide}>
            <span>Como configurar a conta Mercado Pago para receber os pagamentos</span><span>{setupGuide ? "−" : "+"}</span>
          </button>
          {setupGuide && <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-300">
            <ol className="list-decimal space-y-3 pl-5">
              <li>Crie ou acesse uma conta Mercado Pago em nome da operação Órbita. Para a empresa, utilize os dados do CNPJ/MEI e conclua as validações solicitadas pelo Mercado Pago.</li>
              <li>Use o seletor de ambiente acima para alternar entre <b>Testes</b> e <b>Produção</b>. Cada ambiente utiliza seu próprio Access Token e seu próprio segredo de webhook, cadastrados separadamente no Firebase Secret Manager. O prefixo do token não determina o ambiente: o painel Mercado Pago pode fornecer tokens com prefixo <code>APP_USR-</code> também para testes. A troca é global para novos pagamentos e exige confirmação. Pagamentos já criados permanecem vinculados ao ambiente original.</li>
              <li>Não use a Public Key como token e não coloque o Access Token em arquivos .env do frontend, GitHub, Render ou nesta conversa. O servidor valida o formato do Access Token e escolhe o ambiente pelo secret configurado, nunca pelo prefixo.</li>
              <li>Na aplicação Mercado Pago, configure a notificação de <b>Orders (ordens/pedidos)</b> para a URL <code>https://southamerica-east1-comercio-cloud.cloudfunctions.net/sponsorPaymentWebhook</code>. Não selecione somente o evento legado <b>Pagamentos (legacy)</b>: a integração de patrocínio usa a API Orders (<code>POST /v1/orders</code> e <code>GET /v1/orders/{'{'}id{'}'}</code>) e processa notificações do tipo <code>order</code>. Mantenha os segredos de assinatura separados por ambiente.</li>
              <li>No PowerShell, na pasta do projeto, cadastre os dois segredos diretamente no Firebase Secret Manager:</li>
            </ol>
            <pre className="overflow-x-auto rounded-xl bg-black/40 p-4 text-xs text-cyan-100">firebase functions:secrets:set MP_ACCESS_TOKEN_TEST --project comercio-cloud{"\n"}firebase functions:secrets:set MP_WEBHOOK_SECRET_TEST --project comercio-cloud{"\n"}firebase functions:secrets:set MP_ACCESS_TOKEN_PROD --project comercio-cloud{"\n"}firebase functions:secrets:set MP_WEBHOOK_SECRET_PROD --project comercio-cloud</pre>
            <p>Cadastre cada par usando as credenciais correspondentes ao ambiente selecionado no painel Mercado Pago. O prefixo do Access Token não diferencia testes de produção. Mantenha os segredos de assinatura separados conforme o painel; nunca os compartilhe no frontend, GitHub ou nesta conversa.</p>
            <p>Depois, faça o deploy das funções de pagamento. A URL de webhook será <code>https://southamerica-east1-comercio-cloud.cloudfunctions.net/sponsorPaymentWebhook</code>. Cadastre essa URL no Mercado Pago e selecione eventos de pagamento.</p>
            <p className="rounded-xl border border-amber-300/20 bg-amber-300/10 p-3 text-amber-100">A geração do QR Code não confirma recebimento. A Órbita só marcará como pago quando consultar o pagamento no Mercado Pago e receber o status aprovado por webhook assinado.</p>
          </div>}
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#0d1b2a] p-6 text-sm leading-relaxed text-slate-400">
          <h2 className="font-semibold text-slate-200">Formas de pagamento</h2>
          <p className="mt-2">Esta etapa do patrocínio usa Pix do Mercado Pago. Cartão recorrente, Pix Automático, boleto e gestão de assinaturas dos planos Órbita são fluxos separados e ainda precisam de integração, autorização e testes próprios. O cancelamento pelo cliente deve permanecer disponível a qualquer momento, sem multa; cobranças futuras devem parar conforme o ciclo já pago.</p>
        </section>

        <div className="text-center"><a href="/#/home" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> Voltar ao site da Órbita</a></div>
      </main>
      <footer className="border-t border-white/10 px-5 py-7 text-center text-xs text-slate-500">Órbita · Programa de Patrocínio</footer>
    </div>
  );
}
