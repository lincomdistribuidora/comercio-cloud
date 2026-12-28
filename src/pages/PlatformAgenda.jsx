import { useEffect, useRef, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { CalendarDays, Check, Clock, Lock, Mail, MessageCircle, Send, X } from "lucide-react";
import { firebase, isFirebase } from "../infrastructure/firebase";
import { AGENDA_ZONE, DAY_MS, localMinute, defaultAgendaRange, agendaReply, agendaSubject } from "../../functions/src/domain/platformAgenda.js";

const cache = new Map();
const field = "w-full rounded-xl border border-slate-500/40 bg-slate-900/5 px-3 py-2.5 dark:bg-slate-950/30";
const button = "inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 font-semibold text-white disabled:opacity-50";
const secondary = "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-500/40 px-4 py-2.5 font-semibold";
const panel = "space-y-4 rounded-2xl border border-slate-500/30 p-5";
const labels = { pending: "Aguardando análise", approved: "Aceito", declined: "Recusado" };
const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  timeZone: AGENDA_ZONE, dateStyle: "short", timeStyle: "short",
});
const formatDate = ms => dateFormat.format(new Date(ms));
async function callAgenda(data) {
  if (!isFirebase) throw new Error("Configure o Firebase ou o emulador para usar a agenda.");
  return (await httpsCallable(firebase.functions, "platformAgenda")(data)).data;
}
async function publicPage(args) {
  const key = JSON.stringify(args), hit = cache.get(key);
  if (hit && Date.now() - hit.time < 5000) return hit.data;
  const data = await callAgenda(args);
  if (cache.size >= 30) cache.delete(cache.keys().next().value);
  cache.set(key, { time: Date.now(), data });
  return data;
}
function errorText(error) { return error?.message || "Não foi possível concluir a operação."; }

export function PublicAgenda() {
  const [day, setDay] = useState(() => localMinute(Date.now() + DAY_MS).slice(0, 10));
  const [slots, setSlots] = useState([]);
  const [slot, setSlot] = useState("");
  const [slotError, setSlotError] = useState("");
  const [refreshSlots, setRefreshSlots] = useState(0);
  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "", public: false, channels: ["email"] });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [receipt, setReceipt] = useState("");
  const [lookup, setLookup] = useState("");
  const [list, setList] = useState([]);
  const [next, setNext] = useState(null);
  const [range, setRange] = useState(() => defaultAgendaRange(Date.now()));
  const [activeRange, setActiveRange] = useState(range);
  const queryVersion = useRef(0);
  const [listError, setListError] = useState("");
  const [listBusy, setListBusy] = useState(true);
  useEffect(() => {
    let live = true;
    if (day) callAgenda({ action: "availability", day }).then(data => {
      if (live) setSlots(data.slots);
    }).catch(error => { if (live) setSlotError(errorText(error)); });
    return () => { live = false; };
  }, [day, refreshSlots]);
  useEffect(() => {
    let live = true;
    publicPage({ action: "public-list", ...(activeRange || {}) }).then(data => {
      if (live) { setList(data.items); setNext(data.next); }
    }).catch(error => { if (live) setListError(errorText(error)); })
      .finally(() => { if (live) setListBusy(false); });
    return () => { live = false; };
  }, [activeRange]);
  function applyDate(key, value) {
    if (!value) { setListError("Informe as duas datas."); return; }
    const updated = { ...range, [key]: value };
    if (updated.from > updated.to) updated[key === "from" ? "to" : "from"] = value;
    setRange(updated);
    if (updated.from === activeRange.from && updated.to === activeRange.to) return;
    queryVersion.current++;
    setListBusy(true); setListError(""); setList([]); setNext(null); setActiveRange(updated);
  }
  function update(key, value) { setForm(current => ({ ...current, [key]: value })); }
  function channel(name, checked) {
    update("channels", checked ? [...new Set([...form.channels, name])] : form.channels.filter(c => c !== name));
  }
  async function submit(event) {
    event.preventDefault(); setBusy(true); setNotice("");
    try {
      const result = await callAgenda({ action: "create", ...form, publishPending: form.public, localTime: slot });
      cache.clear();
      const code = result.id + "." + result.receipt;
      setReceipt(code); setLookup(code);
      setNotice("Convite enviado para análise. Guarde o comprovante para consultar a resposta.");
      setForm({ name: "", email: "", phone: "", subject: "", message: "", public: false, channels: ["email"] });
      setSlot(""); setSlots([]); setRefreshSlots(n => n + 1);
    } catch (error) {
      setNotice(errorText(error));
      if (error?.code === "functions/already-exists") { setSlot(""); setSlots([]); setRefreshSlots(n => n + 1); }
    }
    finally { setBusy(false); }
  }
  async function checkReceipt(event) {
    event.preventDefault(); setBusy(true); setNotice("");
    try {
      const [id, token] = lookup.trim().split(".");
      const data = await callAgenda({ action: "receipt", id, receipt: token });
      setNotice(labels[data.status] + " · " + formatDate(data.startAt) + (data.response ? " · " + data.response : ""));
    } catch (error) { setNotice(errorText(error)); }
    finally { setBusy(false); }
  }
  async function more() {
    const version = queryVersion.current;
    setListBusy(true); setListError("");
    try {
      const data = await publicPage({ action: "public-list", ...(activeRange || {}), cursor: next });
      if (version === queryVersion.current) { setList(current => [...current, ...data.items]); setNext(data.next); }
    } catch (error) { if (version === queryVersion.current) setListError(errorText(error)); }
    finally { if (version === queryVersion.current) setListBusy(false); }
  }
  return <main className="min-h-screen bg-[#081321] px-4 py-8 text-slate-100">
    <div className="mx-auto orbita-fluid space-y-6">
      <a href="/#/home" className={secondary}>← Voltar ao site</a>
      <header><p className="text-sm font-semibold text-teal-300">Órbita</p>
        <h1 className="text-3xl font-bold">Agenda da plataforma</h1>
        <p className="mt-2 text-slate-300">Solicite uma conversa com a administração. Horários de São Paulo.</p></header>
      <form onSubmit={submit} className={panel}>
        <h2 className="flex items-center gap-2 text-xl font-bold"><CalendarDays size={22}/> Solicitar horário</h2>
        <p className="text-sm text-amber-200"><Clock size={16} className="mr-1 inline"/> Antecedência mínima de 1 hora. Para uma programação mais assertiva, recomendamos 24 horas.</p>
        <div className="orbita-adaptive-grid grid gap-4 sm:grid-cols-2">
          <label>Data<input className={field} type="date" required value={day} onChange={e => {
            setSlot(""); setSlots([]); setSlotError(""); setDay(e.target.value);
          }}/></label>
          <label>Horário<select className={field} required value={slot} onChange={e => setSlot(e.target.value)}>
            <option value="">Selecione</option>{slots.map(s => <option key={s} value={s}>{s.slice(11)}</option>)}
          </select></label>
          {slotError && <p role="alert" className="text-red-300 sm:col-span-2">{slotError}</p>}
          {!slotError && day && !slots.length && <p className="text-sm text-slate-400 sm:col-span-2">Nenhum horário disponível para esta data ou consultando disponibilidade.</p>}
          <label>Nome<input className={field} required maxLength={100} value={form.name} onChange={e => update("name", e.target.value)}/></label>
          <label>E-mail<input className={field} type="email" maxLength={254} value={form.email} onChange={e => update("email", e.target.value)}/></label>
          <label>WhatsApp com DDD<input className={field} type="tel" maxLength={30} value={form.phone} onChange={e => update("phone", e.target.value)}/></label>
        </div>
        <fieldset className="space-y-2"><legend className="font-semibold">Como deseja receber a resposta?</legend>
          <p className="text-sm text-slate-400">Informe pelo menos um contato e selecione os meios correspondentes.</p>
          <div className="flex gap-5">{[["email", "E-mail"], ["whatsapp", "WhatsApp"]].map(([key, label]) =>
            <label key={key} className="flex items-center gap-2"><input type="checkbox" checked={form.channels.includes(key)} onChange={e => channel(key, e.target.checked)}/>{label}</label>)}</div>
        </fieldset>
        <label>Assunto<input className={field} maxLength={120} placeholder="Reunião com a administração da Órbita" value={form.subject} onChange={e => update("subject", e.target.value)}/></label>
        <label>Mensagem<textarea className={field} required maxLength={2000} rows={4} value={form.message} onChange={e => update("message", e.target.value)}/></label>
        <label className="flex items-start gap-2"><input className="mt-1" type="checkbox" checked={form.public} onChange={e => update("public", e.target.checked)}/>
          <span>Publicar meu nome, assunto e mensagem na agenda <small className="block text-slate-400">O convite aparece como pendente até a decisão. Seus contatos nunca aparecem na agenda pública.</small></span></label>
        <button className={button} disabled={busy || !slot}><Send size={17}/> Enviar convite</button>
        {notice && <p role="status" className="rounded-xl bg-slate-800 p-3">{notice}</p>}
        {receipt && <p className="break-all text-sm">Comprovante privado <code>{receipt}</code></p>}
      </form>
      <form onSubmit={checkReceipt} className={panel}>
        <h2 className="flex items-center gap-2 font-bold"><Lock size={18}/> Consultar convite</h2>
        <label>Comprovante privado<input className={field} value={lookup} required onChange={e => setLookup(e.target.value)}/></label>
        <button className={secondary} disabled={busy}>Consultar resposta</button>
      </form>
      <section className={panel}>
        <h2 className="text-xl font-bold">Agenda pública</h2>
        <p className="text-sm text-slate-400">Por padrão, 7 dias antes e 7 dias depois de hoje. A lista é atualizada ao sair de uma data alterada.</p>
        <div className="flex flex-wrap items-end gap-3">
          <label>De<input className={field} type="date" required value={range.from} onChange={e => setRange({ ...range, from: e.target.value })} onBlur={e => applyDate("from", e.target.value)}/></label>
          <label>Até<input className={field} type="date" required value={range.to} onChange={e => setRange({ ...range, to: e.target.value })} onBlur={e => applyDate("to", e.target.value)}/></label>
        </div>
        {listError && <p role="alert">{listError}</p>}
        {!listBusy && !list.length && <p className="text-slate-400">Nenhum convite público neste período.</p>}
        {list.map(item => <article key={item.id} className="rounded-xl border border-slate-500/30 p-4">
          <p className={"text-sm " + (item.status === "pending" ? "text-amber-300" : "text-teal-300")}>{formatDate(item.startAt)} · {labels[item.status]}</p>
          <h3 className="font-bold">{agendaSubject(item.subject)}</h3><p>{item.name}</p><p className="whitespace-pre-wrap break-words">{item.message}</p>
        </article>)}
        {listBusy && <p role="status">Carregando…</p>}
        {next && <button className={secondary} disabled={listBusy} onClick={more}>Próxima página</button>}
      </section>
    </div>
  </main>;
}

export function AgendaAdministration() {
  const [items, setItems] = useState([]);
  const [next, setNext] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState("");
  async function load(cursor = null) {
    setBusy(true);
    try {
      const data = await callAgenda({ action: "admin-list", cursor });
      setItems(current => cursor ? [...current, ...data.items] : data.items); setNext(data.next);
    } catch (error) { setNotice(errorText(error)); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    let live = true;
    callAgenda({ action: "admin-list" }).then(data => {
      if (live) { setItems(data.items); setNext(data.next); }
    }).catch(error => { if (live) setNotice(errorText(error)); })
      .finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, []);
  async function decide(item, status) {
    const note = (drafts[item.id] || "").trim();
    setBusy(true); setNotice("");
    try {
      const { response } = await callAgenda({ action: "decide", id: item.id, status, note });
      setItems(current => current.map(row => row.id === item.id ? { ...row, status, response, formattedResponse: true } : row));
      cache.clear();
      setNotice("Decisão registrada. Use os links para responder pelos meios escolhidos.");
    } catch (error) { setNotice(errorText(error)); }
    finally { setBusy(false); }
  }
  return <section className={panel}>
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">Agenda da plataforma</h2>
      <button className={secondary} disabled={busy} onClick={() => load()}>Atualizar</button></div>
    <p>Analise convites públicos e privados. Horários de São Paulo.</p>
    <a className={secondary} href="/#/agenda" target="_blank" rel="noreferrer">Abrir agenda pública</a>
    {notice && <p role="status">{notice}</p>}
    {!busy && !items.length && <p>Nenhum convite recebido.</p>}
    {items.map(item => <article key={item.id} className={panel}>
      <p className="text-sm font-semibold">{labels[item.status]} · {item.public ? "Público" : "Privado"}</p>
      <h3 className="font-bold">{agendaSubject(item.subject)}</h3>
      <p>{item.name} · {formatDate(item.startAt)}</p>
      <p className="text-sm">Recebido em {formatDate(item.createdAt)}</p>
      <p className="whitespace-pre-wrap break-words">{item.message}</p>
      {item.status === "pending" ? <>
        <label>Mensagem adicional (opcional)<textarea className={field} rows={3} maxLength={2000} value={drafts[item.id] || ""} onChange={e => setDrafts(current => ({ ...current, [item.id]: e.target.value }))}/></label>
        <p className="text-sm text-slate-500">A resposta será preparada com nome, data, horário, assunto e mensagem do convite.</p>
        <div className="flex flex-wrap gap-2">
          <button className={button} disabled={busy} onClick={() => decide(item, "approved")}><Check size={17}/> Aceitar</button>
          <button className={secondary} disabled={busy} onClick={() => decide(item, "declined")}><X size={17}/> Recusar</button>
        </div>
      </> : <>
        <p className="whitespace-pre-wrap">Resposta: {item.formattedResponse ? item.response : agendaReply(item, item.status, item.response)}</p>
        <div className="flex flex-wrap gap-2">
          {item.channels.includes("email") && item.email && <a className={secondary} href={"mailto:" + encodeURIComponent(item.email) + "?subject=" + encodeURIComponent("Órbita · " + agendaSubject(item.subject)) + "&body=" + encodeURIComponent(item.formattedResponse ? item.response : agendaReply(item, item.status, item.response))}><Mail size={17}/> E-mail</a>}
          {item.channels.includes("whatsapp") && item.phone && <a className={secondary} target="_blank" rel="noreferrer" href={"https://wa.me/" + item.phone + "?text=" + encodeURIComponent(item.formattedResponse ? item.response : agendaReply(item, item.status, item.response))}><MessageCircle size={17}/> WhatsApp</a>}
        </div>
      </>}
    </article>)}
    {next && <button className={secondary} disabled={busy} onClick={() => load(next)}>Próxima página</button>}
  </section>;
}
