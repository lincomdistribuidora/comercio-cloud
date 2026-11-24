import { companyAppearance } from "../domain/companyAppearance";
import { useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { repository } from "../application/repository";
import Auth from "./Auth";
import { Button, Card } from "../components/ui";

export function PartnerPortal() {
  const [page, setPage] = useState("overview");
  const [report, setReport] = useState(null);
  const [reportError, setReportError] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [appearance, setAppearance] = useState({backgroundColor:"#f3f6f5",accentColor:"#065f46"});
  const [draft, setDraft] = useState(appearance);
  const [user, setUser] = useState(undefined);
  const [code, setCode] = useState("");
  const [notice,setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => repository.observe(setUser), []);
  const [contact, setContact] = useState({name:"", phone:""});
  const [payout, setPayout] = useState({pixKeyType:"cpf", pixKey:"", pixKeyMasked:"", verificationStatus:"not-provided"});
  useEffect(() => {
    setCode("");
    setContact({name:"", phone:""});
    setNotice("");
    setError("");
    if (!user) return;
    let active = true;
    setBusy(true);
    httpsCallable(firebase.functions, "partnerEnrollment")({action:"lookup"})
      .then(({data}) => {
        if (!active) return;
        if (data.enrolled) {
          if (data.appearance) {setAppearance(data.appearance); setDraft(data.appearance);}
          setCode(data.code);
          setContact(data.contact);
          setPayout({pixKeyType:data.payout?.pixKeyType || "cpf", pixKey:"", pixKeyMasked:data.payout?.pixKeyMasked || "", verificationStatus:data.payout?.verificationStatus || "not-provided"});
        }
      })
      .catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [user?.uid]);
  useEffect(() => {
    setReport(null); setReportError("");
    if (!user || !code) return;
    let active = true;
    httpsCallable(firebase.functions, "partnerReport")({}).then(({data}) => {
      if (active) setReport(data);
    }).catch(e => {if (active) setReportError(e.message);});
    return () => {active = false;};
  }, [user?.uid, code]);
  async function saveAppearance(e) {
    e.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      await httpsCallable(firebase.functions, "partnerEnrollment")({action:"appearance", appearance:draft});
      setAppearance(draft); setNotice("Aparência salva.");
    } catch(e) {setError(e.message);} finally {setBusy(false);}
  }
  async function savePayout(event) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const {data} = await httpsCallable(firebase.functions, "partnerEnrollment")({
        action:"payout",
        payout:{pixKeyType:payout.pixKeyType, pixKey:payout.pixKey},
      });
      setPayout({...payout, pixKey:"", pixKeyMasked:data.payout.pixKeyMasked, verificationStatus:data.payout.verificationStatus});
      setNotice("Chave Pix registrada com proteção criptográfica. A validação e a conexão Mercado Pago ainda são etapas separadas.");
    } catch(e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function enroll(update = false) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await httpsCallable(firebase.functions, "partnerEnrollment")({contact});
      setContact(response.data.contact || {name:"",phone:""});
      setCode(response.data.code);
      if (update) setNotice("Dados de contato atualizados.");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  if (user === undefined) return <p>Carregando…</p>;
  if (!user) return <Auth partner initialRegister onPartnerEnrolled={({code, contact: savedContact}) => { setCode(code); setContact(savedContact || {name:"",phone:""}); }} />;
  const link = new URL("/", window.location.origin);
  link.searchParams.set("indicacao", code);
  link.hash = "/register";
  const activeStores = report?.referrals.filter(r => r.status === "active").length || 0;
  const invalidRange = from && to && from > to;
  const referrals = report?.referrals.filter(r => (!from || r.createdAt?.slice(0,10) >= from) && (!to || r.createdAt?.slice(0,10) <= to)) || [];
  return <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]" data-company-theme="true" style={companyAppearance(appearance.backgroundColor,appearance.accentColor)}>
    <aside className="bg-surface p-6 lg:min-h-screen border-r">
      <a href="/#/parceiros/portal" className="text-3xl font-bold text-brand">◉ Órbita</a>
      <p className="my-6 break-all">{user.email}<br/><span className="text-brand">Parceiro</span></p>
      <nav aria-label="Área do parceiro" className="grid gap-2">
        {[["overview","Visão geral"],["referrals","Clientes indicados"],["earnings","Ganhos e bonificação"],["contact","Meu link e contato"],["payout","Recebimento"],["settings","Configurações"]].map(([id,label]) => <button key={id} aria-current={page===id ? "page" : undefined} className={`rounded-xl p-3 text-left ${page===id ? "bg-emerald-900 text-white" : ""}`} onClick={() => {setPage(id);setNotice("");setError("");}}>{label}</button>)}
        <a className="p-3" href="/#/planos">Planos da Órbita</a>
        <a className="p-3" href="/#/suporte">Central de suporte</a>
        <button className="p-3 text-left" onClick={() => repository.logout()}>Sair</button>
      </nav>
    </aside>
    <main className="mx-auto w-full max-w-6xl space-y-5 p-6 lg:p-10">
    <header className="flex flex-wrap items-center justify-between gap-4"><p>Programa de parceiros</p></header>
    <h1 className="text-3xl font-semibold">Área do parceiro</h1>
    {(page === "contact" || !code) && <Card title="Meu link e contato">
      {code ? <label className="block">Seu link de indicação
        <input className="mt-2 w-full rounded border p-2" readOnly value={link.href} onFocus={e => e.target.select()}/>
      </label> : null}
      <form className="mt-5 grid gap-3" onSubmit={e => {e.preventDefault(); enroll(!!code);}}>
        <label>Nome público do parceiro<input className="block w-full" required maxLength={80} value={contact.name} onChange={e => setContact({...contact,name:e.target.value})}/></label>
        <label>Telefone para contato com DDD<input className="block w-full" type="tel" placeholder="27999999999" required value={contact.phone} onChange={e => setContact({...contact,phone:e.target.value.replace(/[^0-9+]/g,"")})}/></label>
        <p>Seu telefone será utilizado para contato e não será publicado no link de indicação.</p>
        <Button disabled={busy}>{code ? "Salvar meus dados" : "Concluir cadastro de parceiro"}</Button>
      </form>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </Card>}
    {code && (page === "overview" || page === "referrals" || page === "earnings") && <>
      {reportError && <p role="alert">Não foi possível carregar o relatório: {reportError}</p>}
      {!report && !reportError && <p role="status">Carregando relatório…</p>}
      {report && <>
        {page === "overview" && <Card title="Sua evolução">
          <p className="text-3xl font-semibold">{activeStores} clientes ativos indicados</p>
          <p className="mt-3 text-lg font-semibold text-brand">Sua participação: 50% da receita líquida</p>
          <p className="mt-2">Sua participação não depende de faixas progressivas. A comissão é calculada sobre os pagamentos confirmados dos clientes indicados, depois da dedução das tarifas do meio de pagamento.</p>
          <p className="mt-2 text-sm text-slate-500">A comissão permanece recorrente enquanto o cliente indicado estiver pagando e você permanecer elegível ao programa.</p>
        </Card>}
        {page === "referrals" && <Card title="Clientes indicados">
          <div className="mb-4 flex flex-wrap gap-4"><label>De<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Até<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><Button secondary onClick={()=>{setFrom("");setTo("");}}>Limpar filtros</Button></div>
          <p>Filtro pela data da indicação. O status é o atual.</p>
          {invalidRange ? <p role="alert">A data final deve ser igual ou posterior à inicial.</p> : referrals.length ? <ul className="divide-y">{referrals.map(r => <li className="py-3 break-all" key={r.id}>Loja {r.id} · {({active:"Ativa",pending:"Pendente",inactive:"Inativa",inactive_unpaid:"Desativada por falta de pagamento",canceled_by_customer:"Cancelada pelo cliente"})[r.status] || "Em análise"} · {r.createdAt ? new Date(r.createdAt).toLocaleDateString("pt-BR") : "Data indisponível"}</li>)}</ul> : <p className="py-6">Nenhuma indicação neste período.</p>}
        </Card>}
        {page === "earnings" && <>
          <Card title="Comissões — participação de 50%">
            <p>Você recebe 50% da receita líquida dos pagamentos confirmados dos clientes que indicou. Primeiro são descontadas as tarifas do gateway; depois, o valor líquido é dividido em 50% para o parceiro, 20% para a reserva de bonificação e 30% para a operação Órbita.</p>
            <p className="mt-3">Exemplo: em um pagamento bruto de R$ 100,00 com tarifa de R$ 4,00, o líquido é R$ 96,00. Sua participação é R$ 48,00.</p>
            <p className="mt-3">O extrato, a conciliação e a solicitação de repasses serão habilitados quando os pagamentos e webhooks do provedor estiverem integrados. Nenhum saldo estimado é apresentado como dinheiro disponível.</p>
          </Card>
          <Card title="Bonificação anual — ranking por desempenho">
            <p>20% da receita líquida de cada pagamento é destinada à reserva de bonificação anual. A distribuição considera o resultado dos clientes efetivamente pagantes indicados.</p>
            <p className="mt-3">A primeira metade do ranking recebe peso 2 e a segunda metade recebe peso 1. A participação individual depende do fechamento anual, dos pagamentos e estornos conciliados, dos custos apurados e da elegibilidade prevista no regulamento.</p>
            <p className="mt-3">O ranking e os valores individuais só serão exibidos como definitivos após a apuração auditável. Por enquanto, não há saldo de bonificação ou repasse confirmado disponível.</p>
          </Card>
        </>}
      </>}
    </>}
    {code && page === "payout" && <Card title="Dados para recebimento">
      <p className="text-sm">Informe uma chave Pix de sua titularidade. A chave é criptografada no servidor e a tela exibe somente uma versão mascarada.</p>
      <form onSubmit={savePayout} className="mt-5 grid gap-4">
        <label>Tipo de chave Pix<select className="block w-full rounded border p-2" value={payout.pixKeyType} onChange={e=>setPayout({...payout,pixKeyType:e.target.value})}>
          <option value="cpf">CPF</option><option value="cnpj">CNPJ</option><option value="email">E-mail</option><option value="phone">Telefone</option><option value="random">Chave aleatória</option>
        </select></label>
        <label>Chave Pix<input className="block w-full rounded border p-2" required maxLength={100} value={payout.pixKey} onChange={e=>setPayout({...payout,pixKey:e.target.value.trim()})} placeholder="Informe sua chave Pix"/></label>
        {payout.pixKeyMasked && <p className="text-sm">Chave cadastrada: <b>{payout.pixKeyMasked}</b> · Situação: {payout.verificationStatus === "verified" ? "Validada" : "Aguardando validação"}</p>}
        <Button disabled={busy}>{busy ? "Salvando…" : payout.pixKeyMasked ? "Atualizar chave Pix" : "Salvar chave Pix"}</Button>
      </form>
      <div className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        A chave Pix cadastrada não substitui a conexão autorizada da sua conta Mercado Pago. O split e os repasses só poderão ser habilitados após a conta recebedora ser conectada por OAuth e aprovada pelo provedor. Não há transferências reais habilitadas nesta etapa.
      </div>
      {notice && <p role="status" className="mt-3">{notice}</p>}{error && <p role="alert" className="mt-3">{error}</p>}
    </Card>}
    {code && page === "settings" && <Card title="Aparência da área do parceiro"><form onSubmit={saveAppearance} className="grid gap-4">
      <label>Cor do fundo<input type="color" value={draft.backgroundColor} onChange={e=>setDraft({...draft,backgroundColor:e.target.value})}/></label>
      <label>Cor de destaque<input type="color" value={draft.accentColor} onChange={e=>setDraft({...draft,accentColor:e.target.value})}/></label>
      <Button disabled={busy}>Salvar aparência</Button>
      {notice && <p role="status">{notice}</p>}{error && <p role="alert">{error}</p>}
    </form></Card>}
    <p>Você pode indicar a Órbita sem ter uma loja.</p>
    <details><summary>Também sou lojista ou funcionário</summary>
      <a href="/?area=loja#/app">Acessar ou cadastrar minha loja</a>
    </details>
    <a className="block" href="/#/planos">Consultar planos</a>
    <button className="ml-5" onClick={async () => {setCode("");setError("");await repository.logout();}}>Sair</button>
  </main></div>;
}
