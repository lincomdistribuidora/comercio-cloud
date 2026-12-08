import { useCallback, useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { firebase } from "../infrastructure/firebase";
import { repository } from "../application/repository";
import { Button, Card, Field } from "../components/ui";
import Auth from "./Auth";
import { NotificationPreferences } from "../components/NotificationPreferences";

const statusLabels = {open:"Aberto",in_progress:"Em atendimento",waiting_user:"Aguardando você",resolved:"Concluído (validado)",closed:"Encerrado"};
const priorityLabels = {low:"Baixa",normal:"Normal",high:"Alta",urgent:"Urgente"};
function ticketDate(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  if (typeof value === "number") return new Date(value);
  if (typeof value === "string") return new Date(value);
  if (typeof value.seconds === "number") return new Date(value.seconds * 1000);
  if (typeof value._seconds === "number") return new Date(value._seconds * 1000);
  return null;
}
const allowedTypes = ["image/png","image/jpeg","image/webp","application/pdf","text/plain","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document"];

export function Support() {
  const [user,setUser] = useState(undefined);
  const supportParams = new URLSearchParams(window.location.hash.split("?")[1] || "");
  const tenantId = supportParams.get("tenantId") || "";
  const partnerSource = supportParams.get("source") === "socio";
  const requestedType = supportParams.get("type") === "new_module" ? "new_module" : "existing_issue";
  const [tickets,setTickets] = useState([]);
  const [isAdmin,setIsAdmin] = useState(false);
  const [filters,setFilters] = useState({from:"",to:"",type:"",priority:"",status:"",sort:"newest"});
  const [priorityDraft,setPriorityDraft] = useState({});
  const [loading,setLoading] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [files,setFiles] = useState([]);
  const [reply,setReply] = useState({});
  const [adminNote,setAdminNote] = useState({});
  const [statusDraft,setStatusDraft] = useState({});
  useEffect(()=>repository.observe(setUser),[]);
  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true); setError("");
    try {
      const {data} = await httpsCallable(firebase.functions,"supportTickets")({action:"list"});
      setIsAdmin(data?.isAdmin === true);
      setTickets(Array.isArray(data?.tickets) ? data.tickets : (Array.isArray(data) ? data : []));
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  }, [user]);
  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  async function create(event) {
    event.preventDefault();
    const form=event.currentTarget;
    const data=new FormData(form);
    const selected=[...files];
    if(selected.some(file=>!allowedTypes.includes(file.type)||file.size>20*1024*1024)) {
      setError("Anexo inválido. Use imagem, PDF ou documento permitido de até 20 MB.");
      return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      const created=await httpsCallable(firebase.functions,"supportTickets")({
        action:"create",
        type:data.get("type"),
        title:data.get("title"),
        category:data.get("category"),
        priority:data.get("priority"),
        description:data.get("description"),
        tenantId,
      });
      for(const file of selected) {
        const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,120);
        const storagePath="support/"+user.uid+"/"+created.data.id+"/"+crypto.randomUUID()+"-"+safeName;
        await uploadBytes(ref(firebase.storage,storagePath),file,{contentType:file.type});
        await httpsCallable(firebase.functions,"supportTickets")({
          action:"attach",ticketId:created.data.id,storagePath,name:file.name,size:file.size,type:file.type,
        });
      }
      form.reset(); setFiles([]); setNotice("Chamado "+created.data.number+" registrado.");
      await load();
    } catch(e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function sendReply(ticketId) {
    const body=String(reply[ticketId]||"").trim();
    if(!body) return;
    setBusy(true); setError("");
    try {
      await httpsCallable(firebase.functions,"supportTickets")({action:"reply",ticketId,body});
      setReply(current=>({...current,[ticketId]:""}));
      await load();
    } catch(e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function updateTicket(ticket) {
    setBusy(true); setError("");
    try {
      await httpsCallable(firebase.functions,"supportTickets")({
        action:"update",ticketId:ticket.id,status:statusDraft[ticket.id]||ticket.status,priority:priorityDraft[ticket.id]||ticket.priority,note:adminNote[ticket.id]||"",
      });
      setNotice("Chamado atualizado.");
      setStatusDraft(v=>{const n={...v};delete n[ticket.id];return n;});
      setPriorityDraft(v=>{const n={...v};delete n[ticket.id];return n;});
      setAdminNote(v=>{const n={...v};delete n[ticket.id];return n;});
      await load();
    } catch(e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function reopenTicket(ticketId) {
    setBusy(true); setError(""); setNotice("");
    try {
      await httpsCallable(firebase.functions,"supportTickets")({action:"reopen",ticketId});
      setNotice("Chamado reaberto. Você já pode continuar a conversa.");
      setStatusDraft(v=>{const n={...v};delete n[ticketId];return n;});
      await load();
    } catch(e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function openAttachment(file) {
    try {
      const url=file.signedUrl || await getDownloadURL(ref(firebase.storage,file.storagePath));
      window.open(url,"_blank","noopener,noreferrer");
    } catch(e) { setError("Não foi possível abrir o anexo: "+e.message); }
  }
  if(user===undefined) return <main className="p-8">Carregando suporte…</main>;
  if(!user) return <Auth partner={partnerSource} initialRegister={partnerSource}/>;
  const visibleTickets = tickets.filter(ticket => {
    if (!isAdmin) return true;
    const opened = ticketDate(ticket.createdAt);
    if (filters.from && (!opened || opened < new Date(filters.from + "T00:00:00"))) return false;
    if (filters.to && (!opened || opened > new Date(filters.to + "T23:59:59.999"))) return false;
    if (filters.type && ticket.type !== filters.type) return false;
    if (filters.priority && ticket.priority !== filters.priority) return false;
    if (filters.status && ticket.status !== filters.status) return false;
    return true;
  }).sort((a,b) => {
    const av = ticketDate(a.createdAt)?.getTime() || 0;
    const bv = ticketDate(b.createdAt)?.getTime() || 0;
    return filters.sort === "oldest" ? av-bv : bv-av;
  });
  return <main className="mx-auto max-w-5xl space-y-6 p-6 lg:p-10">
    <nav aria-label="Navegação do suporte" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700"><a className="font-semibold text-brand" href="/#/home">Órbita · Página inicial</a><div className="flex flex-wrap gap-2 text-sm"><a className="rounded-lg px-3 py-2 underline" href="/#/parceiros">Benefícios para sócios</a>{partnerSource&&<a className="rounded-lg px-3 py-2 underline" href="/#/parceiros/portal">Voltar à área do sócio</a>}<a className="rounded-lg px-3 py-2 underline" href="/#/login">Entrar como cliente Órbita</a></div></nav>
    <header><p className="text-sm font-semibold uppercase tracking-widest text-brand">Atendimento Órbita</p><h1 className="mt-2 text-3xl font-semibold">Central de suporte</h1><p className="mt-2 text-sm text-slate-500">{isAdmin?"Acompanhe e gerencie os chamados de clientes e sócios da Órbita.":"Abra solicitações, acompanhe o histórico e responda à equipe de atendimento."}</p><p className="mt-2 text-sm">Destino do suporte Órbita: <strong>yuri.takeo.miyazaki@gmail.com</strong></p></header>
    {!isAdmin&&<NotificationPreferences compact supportOnly />}
    {!isAdmin&&<Card title="Abrir novo chamado">
      <form onSubmit={create} className="grid gap-4 sm:grid-cols-2">
        <label>Tipo de solicitação<select name="type" defaultValue={requestedType} className="block w-full rounded border p-2"><option value="existing_issue">Problema ou ajuste em funcionalidade existente</option><option value="new_module">Solicitação de novo módulo</option></select></label>
        <Field label="Categoria" name="category" required placeholder="Ex.: Financeiro, vendas, acesso…"/>
        <Field label="Assunto" name="title" required maxLength={120}/>
        <label>Prioridade<select name="priority" className="block w-full rounded border p-2"><option value="normal">Normal</option><option value="low">Baixa</option><option value="high">Alta</option><option value="urgent">Urgente</option></select></label>
        <label className="sm:col-span-2">Descrição<textarea name="description" required maxLength={5000} rows={5} className="mt-1 block w-full rounded-xl border border-slate-300 bg-transparent p-3 dark:border-slate-700" placeholder="Descreva o que aconteceu ou explique a necessidade do novo módulo."/></label>
        <label className="sm:col-span-2">Anexos (até 10 arquivos, 20 MB cada)<input className="mt-2 block w-full" type="file" multiple accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.doc,.docx" onChange={e=>setFiles([...e.target.files].slice(0,10))}/><span className="text-xs text-slate-500">{files.length} arquivo(s) selecionado(s)</span></label>
        <div className="sm:col-span-2"><Button disabled={busy}>{busy?"Enviando…":"Registrar chamado"}</Button></div>
      </form>
    </Card>}
    {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    <Card title={isAdmin?"Gestão de chamados — clientes e sócios":"Meus chamados"}>
      {isAdmin&&<div className="mb-4 grid gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800 sm:grid-cols-3">
        <label className="text-sm">Abertura a partir de<input type="date" value={filters.from} onChange={e=>setFilters(v=>({...v,from:e.target.value}))} className="mt-1 block w-full rounded border bg-surface p-2 text-ink dark:bg-slate-900 dark:text-slate-100"/></label>
        <label className="text-sm">Abertura até<input type="date" value={filters.to} onChange={e=>setFilters(v=>({...v,to:e.target.value}))} className="mt-1 block w-full rounded border bg-surface p-2 text-ink dark:bg-slate-900 dark:text-slate-100"/></label>
        <label className="text-sm">Ordenar por data<select value={filters.sort} onChange={e=>setFilters(v=>({...v,sort:e.target.value}))} className="mt-1 block w-full rounded border bg-surface p-2 text-ink dark:bg-slate-900 dark:text-slate-100"><option value="newest">Mais recentes primeiro</option><option value="oldest">Mais antigos primeiro</option></select></label>
        <label className="text-sm">Tipo<select value={filters.type} onChange={e=>setFilters(v=>({...v,type:e.target.value}))} className="mt-1 block w-full rounded border bg-surface p-2 text-ink dark:bg-slate-900 dark:text-slate-100"><option value="">Todos</option><option value="existing_issue">Problema/ajuste</option><option value="new_module">Novo módulo</option></select></label>
        <label className="text-sm">Prioridade<select value={filters.priority} onChange={e=>setFilters(v=>({...v,priority:e.target.value}))} className="mt-1 block w-full rounded border bg-surface p-2 text-ink dark:bg-slate-900 dark:text-slate-100"><option value="">Todas</option>{Object.entries(priorityLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <label className="text-sm">Situação<select value={filters.status} onChange={e=>setFilters(v=>({...v,status:e.target.value}))} className="mt-1 block w-full rounded border bg-surface p-2 text-ink dark:bg-slate-900 dark:text-slate-100"><option value="">Todas</option>{Object.entries(statusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <div className="flex items-end gap-2 sm:col-span-3"><p className="flex-1 text-sm text-slate-500">{visibleTickets.length} de {tickets.length} chamado(s)</p><Button secondary onClick={()=>setFilters({from:"",to:"",type:"",priority:"",status:"",sort:"newest"})}>Limpar filtros</Button><Button secondary disabled={loading} onClick={load}>{loading?"Atualizando…":"Atualizar fila"}</Button></div>
      </div>}
      {!isAdmin&&<div className="mb-4 flex items-center justify-between"><p className="text-sm text-slate-500">{tickets.length} chamado(s)</p><Button secondary disabled={loading} onClick={load}>{loading?"Atualizando…":"Atualizar"}</Button></div>}
      {loading&&!tickets.length&&<p>Carregando chamados…</p>}
      {!tickets.length&&!loading&&<p className="rounded-xl border border-dashed p-6 text-sm text-slate-500">Nenhum chamado encontrado.</p>}
      {!!tickets.length&&!visibleTickets.length&&<p className="rounded-xl border border-dashed p-6 text-sm text-slate-500">Nenhum chamado corresponde aos filtros selecionados.</p>}
      <div className="space-y-4">
        {visibleTickets.map(ticket=><article key={ticket.id} className="rounded-2xl border border-slate-200 p-5 dark:border-slate-700">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs text-slate-500">{ticket.number} · {ticket.requesterEmail||ticket.requesterUid}{ticket.tenantId?" · Estabelecimento: "+ticket.tenantId:""}{isAdmin&&" · Perfil: "+(ticket.requesterRoles||["cliente"]).map(role=>({admin:"Admin",socio:"Sócio",cliente:"Cliente"}[role]||role)).join(" / ")}</p><p className="mt-1 text-xs text-slate-500">Aberto em {ticketDate(ticket.createdAt)?.toLocaleString("pt-BR")||"Data indisponível"}</p><h3 className="mt-1 text-lg font-semibold">{ticket.title}</h3><p className="mt-1 text-sm text-slate-500">{ticket.category} · {ticket.type==="new_module"?"Novo módulo":"Funcionalidade existente"}</p></div><div className="text-right text-sm"><p className="font-semibold">{statusLabels[ticket.status]||ticket.status}</p><p className="text-slate-500">Prioridade {priorityLabels[ticket.priority]||ticket.priority}</p></div></div>
          <p className="mt-4 whitespace-pre-wrap text-sm">{ticket.description}</p>
          {ticket.errorReport&&ticket.diagnostics&&<details className="mt-3 rounded-xl border border-amber-300 p-3 dark:border-amber-800"><summary className="cursor-pointer text-sm font-semibold">Diagnóstico técnico enviado ({ticket.diagnostics.errors?.length||0} erro(s))</summary><p className="mt-2 text-xs text-slate-500">Página: {ticket.diagnostics.page||"—"} · Versão: {ticket.diagnostics.appVersion||"—"} · Navegador: {ticket.diagnostics.userAgent||"—"}</p><pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-100 p-3 text-xs dark:bg-slate-900">{JSON.stringify(ticket.diagnostics.errors||[],null,2)}</pre></details>}{isAdmin&&ticket.errorReport&&ticket.history?.some(item=>item.note)&&<details className="mt-2 text-xs"><summary>Histórico de validação</summary>{ticket.history.filter(item=>item.note).map((item,index)=><p key={index} className="mt-1">{item.createdAt?new Date(item.createdAt).toLocaleString("pt-BR"):""} · {item.note}</p>)}</details>}
          {ticket.attachments?.length>0&&<div className="mt-3"><p className="text-xs font-semibold text-slate-500">Anexos</p>{ticket.attachments.map(file=><button key={file.storagePath} className="mr-3 mt-1 text-sm text-brand underline" onClick={()=>openAttachment(file)}>{file.name}</button>)}</div>}
          <div className="mt-4 space-y-3 border-t pt-3 dark:border-slate-700">
            {(ticket.messages||[]).map(message=><div key={message.id} className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800"><p className="font-semibold">{message.actorName||"Usuário"} <span className="font-normal text-slate-500">· {message.createdAt?new Date(message.createdAt).toLocaleString("pt-BR"):""}</span></p><p className="mt-1 whitespace-pre-wrap">{message.body}</p></div>)}
            {ticket.status!=="closed"&&<div className="flex flex-col gap-2 sm:flex-row"><input className="min-w-0 flex-1 rounded-xl border bg-transparent p-2" value={reply[ticket.id]||""} onChange={e=>setReply(current=>({...current,[ticket.id]:e.target.value}))} placeholder="Escreva uma resposta…"/><Button disabled={busy||!String(reply[ticket.id]||"").trim()} onClick={()=>sendReply(ticket.id)}>Responder</Button></div>}
          </div>
          {["resolved","closed"].includes(ticket.status)&&<Button secondary disabled={busy} onClick={()=>reopenTicket(ticket.id)}>Reabrir chamado</Button>}
          {isAdmin&&<div className="mt-4 grid gap-2 border-t pt-3 dark:border-slate-700 sm:grid-cols-[1fr_1fr_2fr_auto]"><select className="rounded border bg-transparent p-2" value={statusDraft[ticket.id]||ticket.status} onChange={e=>setStatusDraft(current=>({...current,[ticket.id]:e.target.value}))}>{Object.entries(statusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select><select className="rounded border bg-transparent p-2" value={priorityDraft[ticket.id]||ticket.priority} onChange={e=>setPriorityDraft(current=>({...current,[ticket.id]:e.target.value}))}>{Object.entries(priorityLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select><input className="rounded border bg-transparent p-2" value={adminNote[ticket.id]||""} onChange={e=>setAdminNote(current=>({...current,[ticket.id]:e.target.value}))} placeholder={ticket.errorReport?"Teste realizado para validar a correção (obrigatório ao concluir)":"Nota interna do histórico (opcional)"}/><Button disabled={busy} onClick={()=>updateTicket(ticket)}>Atualizar status</Button></div>}
        </article>)}
      </div>
    </Card>
    <a className="text-sm text-brand underline" href="/#/home">Voltar à Órbita</a>
  </main>;
}
