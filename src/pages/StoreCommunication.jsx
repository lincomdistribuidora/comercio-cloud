import { isMirror } from "../infrastructure/mirrorSession.js";
import { useCallback, useEffect, useState } from "react";
import { httpsCallable } from "../infrastructure/mirrorCallable.js";
import { firebase, isFirebase } from "../infrastructure/firebase";
import { Button, Card, Field } from "../components/ui";

/** Conversas privadas e canais autorizados pelo proprietário. */
export function StoreCommunication({ tenantId }) {
  const [threads, setThreads] = useState([]), [employees, setEmployees] = useState([]);
  const [owner, setOwner] = useState(false), [selected, setSelected] = useState("");
  const [messages, setMessages] = useState([]), [body, setBody] = useState("");
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null), [name, setName] = useState(""), [participants, setParticipants] = useState([]);
  const call = useCallback(async (action, payload = {}) => {
    if (!isFirebase && !isMirror) throw Error("O portal de comunicação requer conexão com o Firebase.");
    return (await httpsCallable(firebase.functions, "storeCommunication")({ tenantId, action, ...payload })).data;
  }, [tenantId]);
  const load = useCallback(async () => {
    const data = await call("list");
    setThreads(data.threads); setEmployees(data.employees || []); setOwner(data.owner);
    setSelected(old => data.threads.some(t => t.id === old) ? old : data.threads[0]?.id || "");
  }, [call]);
  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(() => { void load().catch(e => { if (live) setError(e.message); }); }, 0);
    return () => { live = false; clearTimeout(timer); };
  }, [load]);
  useEffect(() => {
    if (!selected) return undefined;
    let live = true;
    const refresh = () => call("read", { threadId:selected }).then(data => { if (live) setMessages(data.messages); })
      .catch(e => { if (live) setError(e.message); });
    refresh();
    const timer = window.setInterval(refresh, 10000);
    return () => { live = false; clearInterval(timer); };
  }, [selected, call]);
  async function send(event) {
    event.preventDefault();
    if (!body.trim() || !selected) return;
    setBusy(true); setError("");
    try {
      await call("send", { threadId:selected, message:body });
      setBody("");
      setMessages((await call("read", { threadId:selected })).messages);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function saveChannel(event) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      await call("saveChannel", { name, employeeUids:participants, ...(editing !== "new" ? {channelId:editing} : {}) });
      setEditing(null); await load();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <div className="space-y-4">
    <Card title="Comunicação da empresa" description="Converse com o proprietário ou nos canais autorizados.">
      {error && <p role="alert" className="mb-3 text-red-600">{error}</p>}
      {owner && <Button secondary type="button" onClick={() => { setEditing("new"); setName(""); setParticipants([]); }}>Criar canal</Button>}
      {editing && <form onSubmit={saveChannel} className="my-4 space-y-3 rounded-xl border p-4">
        <Field label="Nome do canal" value={name} onChange={e => setName(e.target.value)} maxLength={80} required />
        <p className="text-sm">Funcionários com acesso</p>
        <div className="grid gap-2 sm:grid-cols-2">{employees.map(employee => <label key={employee.uid} className="flex items-center gap-2">
          <input className="w-auto" type="checkbox" checked={participants.includes(employee.uid)}
            onChange={e => setParticipants(old => e.target.checked ? [...old, employee.uid] : old.filter(id => id !== employee.uid))} />{employee.name}
        </label>)}</div>
        <Button disabled={busy}>Salvar canal</Button> <Button secondary type="button" onClick={() => setEditing(null)}>Cancelar</Button>
      </form>}
      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(180px,1fr)_3fr]">
        <div className="space-y-2">
          {threads.map(thread => <button key={thread.id} type="button" onClick={() => { setSelected(thread.id); setMessages([]); setBody(""); setError(""); }}
            className={`block w-full rounded-lg border p-3 text-left text-sm ${selected === thread.id ? "border-brand bg-brand/10" : "border-slate-400/30"}`}>{thread.name}</button>)}
        </div>
        <section className="min-w-0 space-y-3">
          {selected && owner && selected.startsWith("channel_") && <Button secondary type="button" onClick={() => {
            const channel = threads.find(t => t.id === selected);
            setEditing(selected.slice(8)); setName(channel.name); setParticipants(channel.employeeUids || []);
          }}>Gerenciar canal selecionado</Button>}
          <div className="max-h-96 min-h-32 space-y-2 overflow-y-auto rounded-xl border border-slate-400/30 p-3" aria-live="polite">
            {!messages.length && <p className="text-sm">Nenhuma mensagem nesta conversa.</p>}
            {messages.map(message => <article key={message.id} className="rounded-lg bg-slate-400/10 p-3">
              <p className="text-xs font-semibold">{message.senderName} · {new Date(message.date).toLocaleString("pt-BR")}</p>
              <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
            </article>)}
          </div>
          {selected && <form onSubmit={send} className="space-y-2">
            <Field label="Mensagem"><textarea value={body} onChange={e => setBody(e.target.value)} maxLength={2000} required rows={3} /></Field>
            <Button disabled={busy || !body.trim()}>Enviar</Button>
          </form>}
        </section>
      </div>
    </Card>
  </div>;
}
