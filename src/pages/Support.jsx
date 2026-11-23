import { useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { firebase } from "../infrastructure/firebase";
import { repository } from "../application/repository";
import { Button, Card, Field } from "../components/ui";
import Auth from "./Auth";

const statusLabels = {open:"Aberto",in_progress:"Em atendimento",waiting_user:"Aguardando você",resolved:"Resolvido",closed:"Encerrado"};
const priorityLabels = {low:"Baixa",normal:"Normal",high:"Alta",urgent:"Urgente"};
const allowedTypes = ["image/png","image/jpeg","image/webp","application/pdf","text/plain","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document"];

export function Support() {
  const [user,setUser] = useState(undefined);
  const tenantId = new URLSearchParams(window.location.hash.split("?")[1] || "").get("tenantId") || "";
  const [tickets,setTickets] = useState([]);
  const [loading,setLoading] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [files,setFiles] = useState([]);
  const [reply,setReply] = useState({});
  const [adminNote,setAdminNote] = useState({});
  const [statusDraft,setStatusDraft] = useState({});
  useEffect(()=>repository.observe(setUser),[]);
  async function load() {
    if (!user) return;
    setLoading(true); setError("");
    try {
      const {data} = await httpsCallable(firebase.functions,"supportTickets")({action:"list"});
      setTickets(data || []);
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  }
  useEffect(()=>{load();},[user?.uid]);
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
        action:"update",ticketId:ticket.id,status:statusDraft[ticket.id]||ticket.status,note:adminNote[ticket.id]||"",
      });
      setNotice("Chamado atualizado.");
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
  if(!user) return <Auth/>;
  return <main className="mx-auto max-w-5xl space-y-6 p-6 lg:p-10">
    <header><p className="text-sm font-semibold uppercase tracking-widest text-brand">Atendimento Órbita</p><h1 className="mt-2 text-3xl font-semibold">Central de suporte</h1><p className="mt-2 text-sm text-slate-500">Abra solicitações, acompanhe o histórico e responda à equipe de atendimento.</p></header>
    <Card title="Abrir novo chamado">
      <form onSubmit={create} className="grid gap-4 sm:grid-cols-2">
        <label>Tipo de solicitação<select name="type" className="block w-full rounded border p-2"><option value="existing_issue">Problema ou ajuste em funcionalidade existente</option><option value="new_module">Solicitação de novo módulo</option></select></label>
        <Field label="Categoria" name="category" required placeholder="Ex.: Financeiro, vendas, acesso…"/>
        <Field label="Assunto" name="title" required maxLength={120}/>
        <label>Prioridade<select name="priority" className="block w-full rounded border p-2"><option value="normal">Normal</option><option value="low">Baixa</option><option value="high">Alta</option><option value="urgent">Urgente</option></select></label>
        <label className="sm:col-span-2">Descrição<textarea name="description" required maxLength={5000} rows={5} className="mt-1 block w-full rounded-xl border border-slate-300 bg-transparent p-3 dark:border-slate-700" placeholder="Descreva o que aconteceu ou explique a necessidade do novo módulo."/></label>
        <label className="sm:col-span-2">Anexos (até 10 arquivos, 20 MB cada)<input className="mt-2 block w-full" type="file" multiple accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.doc,.docx" onChange={e=>setFiles([...e.target.files].slice(0,10))}/><span className="text-xs text-slate-500">{files.length} arquivo(s) selecionado(s)</span></label>
        <div className="sm:col-span-2"><Button disabled={busy}>{busy?"Enviando…":"Registrar chamado"}</Button></div>
      </form>
    </Card>
    {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    <Card title={user.platformAdmin?"Fila de chamados da plataforma":"Meus chamados"}>
      <div className="mb-4 flex items-center justify-between"><p className="text-sm text-slate-500">{tickets.length} chamado(s)</p><Button secondary disabled={loading} onClick={load}>{loading?"Atualizando…":"Atualizar"}</Button></div>
      {loading&&!tickets.length&&<p>Carregando chamados…</p>}
      {!tickets.length&&!loading&&<p className="rounded-xl border border-dashed p-6 text-sm text-slate-500">Nenhum chamado encontrado.</p>}
      <div className="space-y-4">
        {tickets.map(ticket=><article key={ticket.id} className="rounded-2xl border border-slate-200 p-5 dark:border-slate-700">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs text-slate-500">{ticket.number} · {ticket.requesterEmail||ticket.requesterUid}</p><h3 className="mt-1 text-lg font-semibold">{ticket.title}</h3><p className="mt-1 text-sm text-slate-500">{ticket.category} · {ticket.type==="new_module"?"Novo módulo":"Funcionalidade existente"}</p></div><div className="text-right text-sm"><p className="font-semibold">{statusLabels[ticket.status]||ticket.status}</p><p className="text-slate-500">Prioridade {priorityLabels[ticket.priority]||ticket.priority}</p></div></div>
          <p className="mt-4 whitespace-pre-wrap text-sm">{ticket.description}</p>
          {ticket.attachments?.length>0&&<div className="mt-3"><p className="text-xs font-semibold text-slate-500">Anexos</p>{ticket.attachments.map(file=><button key={file.storagePath} className="mr-3 mt-1 text-sm text-brand underline" onClick={()=>openAttachment(file)}>{file.name}</button>)}</div>}
          <div className="mt-4 space-y-3 border-t pt-3 dark:border-slate-700">
            {(ticket.messages||[]).map(message=><div key={message.id} className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800"><p className="font-semibold">{message.actorName||"Usuário"} <span className="font-normal text-slate-500">· {message.createdAt?new Date(message.createdAt).toLocaleString("pt-BR"):""}</span></p><p className="mt-1 whitespace-pre-wrap">{message.body}</p></div>)}
            {ticket.status!=="closed"&&<div className="flex flex-col gap-2 sm:flex-row"><input className="min-w-0 flex-1 rounded-xl border bg-transparent p-2" value={reply[ticket.id]||""} onChange={e=>setReply(current=>({...current,[ticket.id]:e.target.value}))} placeholder="Escreva uma resposta…"/><Button disabled={busy||!String(reply[ticket.id]||"").trim()} onClick={()=>sendReply(ticket.id)}>Responder</Button></div>}
          </div>
          {user.platformAdmin&&<div className="mt-4 grid gap-2 border-t pt-3 dark:border-slate-700 sm:grid-cols-[1fr_2fr_auto]"><select className="rounded border bg-transparent p-2" value={statusDraft[ticket.id]||ticket.status} onChange={e=>setStatusDraft(current=>({...current,[ticket.id]:e.target.value}))}>{Object.entries(statusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select><input className="rounded border bg-transparent p-2" value={adminNote[ticket.id]||""} onChange={e=>setAdminNote(current=>({...current,[ticket.id]:e.target.value}))} placeholder="Nota interna do histórico (opcional)"/><Button disabled={busy} onClick={()=>updateTicket(ticket)}>Atualizar status</Button></div>}
        </article>)}
      </div>
    </Card>
    <a className="text-sm text-brand underline" href="/#/home">Voltar à Órbita</a>
  </main>;
}
