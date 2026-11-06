import { companyAppearance } from "../domain/companyAppearance";
import { rateFor } from "../domain/partnerLedger";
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
        {[["overview","Visão geral"],["referrals","Clientes indicados"],["earnings","Ganhos e bonificação"],["contact","Meu link e contato"],["settings","Configurações"]].map(([id,label]) => <button key={id} aria-current={page===id ? "page" : undefined} className={`rounded-xl p-3 text-left ${page===id ? "bg-emerald-900 text-white" : ""}`} onClick={() => {setPage(id);setNotice("");setError("");}}>{label}</button>)}
        <a className="p-3" href="/#/planos">Planos da Órbita</a>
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
      </form>}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </Card>}
    {code && (page === "overview" || page === "referrals" || page === "earnings") && <>
      {reportError && <p role="alert">Não foi possível carregar o relatório: {reportError}</p>}
      {!report && !reportError && <p role="status">Carregando relatório…</p>}
      {report && <>
        {page === "overview" && <Card title="Sua evolução">
          <p className="text-3xl font-semibold">{activeStores} clientes ativos · {rateFor(activeStores)}% de comissão</p>
          <progress className="mt-4 w-full" aria-label="Lojas ativas para atingir 20%" value={Math.min(activeStores,20)} max={20}/>
          <p>{activeStores >= 20 ? "Faixa máxima atingida." : `Faltam ${20-activeStores} clientes ativos para atingir 20%.`}</p>
          <p className="mt-3">1–9 clientes: 5% · 10–14: 10% · 15–19: 15% · 20 ou mais: 20%.</p>
          <p>A comissão depende de pagamentos confirmados. A faixa atual não recalcula ganhos anteriores.</p>
        </Card>}
        {page === "referrals" && <Card title="Clientes indicados">
          <div className="mb-4 flex flex-wrap gap-4"><label>De<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Até<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><Button secondary onClick={()=>{setFrom("");setTo("");}}>Limpar filtros</Button></div>
          <p>Filtro pela data da indicação. O status é o atual.</p>
          {invalidRange ? <p role="alert">A data final deve ser igual ou posterior à inicial.</p> : referrals.length ? <ul className="divide-y">{referrals.map(r => <li className="py-3 break-all" key={r.id}>Loja {r.id} · {({active:"Ativa",pending:"Pendente",inactive:"Inativa"})[r.status] || "Em análise"} · {r.createdAt ? new Date(r.createdAt).toLocaleDateString("pt-BR") : "Data indisponível"}</li>)}</ul> : <p className="py-6">Nenhuma indicação neste período.</p>}
        </Card>}
        {page === "earnings" && <>
          <Card title="Comissões recebidas"><p>Apuração financeira ainda não integrada. Não há saldo ou pagamentos confirmados disponíveis para consulta.</p><p>Os ganhos por período serão exibidos após a integração dos pagamentos, estornos e repasses.</p></Card>
          <Card title="Bônus anual — 20% do lucro líquido elegível">
            <p>Além da comissão por indicação, a regra comercial prevê um bônus de 20% sobre o lucro líquido efetivamente gerado pelos clientes indicados em cada ciclo de 12 meses, conforme prazo dos contratos, permanência dos clientes e pagamentos realizados.</p>
            <p className="mt-3">Exemplo fictício: 20 clientes com R$ 80 de lucro líquido mensal cada, ativos por 12 meses, geram R$ 19.200 de lucro líquido acumulado. O bônus ilustrativo de 20% seria R$ 3.840.</p>
            <p className="mt-3">A apuração financeira e os repasses ainda não estão integrados ao sistema. Este exemplo não representa saldo disponível ou promessa de pagamento; a apuração dependerá dos dados reais e do contrato de parceria.</p>
          </Card>
        </>}
      </>}
    </>}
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
