import { isMirror } from "../infrastructure/mirrorSession.js";
import { cashPolicyErrorMessage } from "../domain/cashPolicyFeedback.js";
import { connectionState } from "../application/connectionMode.js";
import { cashBusinessDate } from "../../functions/src/domain/cashPolicy.js";
import { useCallback, useEffect, useState } from "react";
import { httpsCallable } from "../infrastructure/mirrorCallable.js";
import { firebase, isFirebase } from "../infrastructure/firebase";
import { money } from "../pages/shared";
import { Button, Field } from "./ui";
import { Banknote, ArrowDownLeft, ArrowUpRight, ClipboardCheck, History, Settings2, Users, Wallet, PackageCheck, RefreshCw, CheckCircle2, LockKeyhole } from "lucide-react";

function parseAmount(value) {
  const text = String(value ?? "").trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  const n = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(n) && n <= 1e11 ? n : null;
}

/** A conferência usa saldos do servidor e exige conexão para evitar caixas concorrentes. */
export function CashRegister({ tenantId, currency = "BRL", settings, member, run, busy:workspaceBusy, onOpenStock }) {
  const [tab, setTab] = useState("overview");
  const required = settings?.cashRegisterRequired !== false;
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState({});
  const [counted, setCounted] = useState({});
  const [method, setMethod] = useState("");
  const [kind, setKind] = useState("deposit");
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const [confirmClose, setConfirmClose] = useState(false);
  const [message, setMessage] = useState("");
  const call = useCallback(async (operation, payload = {}) => {
    if (!isFirebase && !isMirror) throw Error("O controle de caixa exige o Firebase conectado.");
    const result = await httpsCallable(firebase.functions, "cashRegister", { timeout:120000 })({ tenantId, operation, ...payload });
    return result.data;
  }, [tenantId]);
  const refresh = useCallback(async () => {
    const result = await call("inspect");
    setData(result);
    return result;
  }, [call]);
  useEffect(() => {
    let active = true;
    call("inspect").then(result => { if (active) setData(result); })
      .catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [call]);
  const format = n => money(n || 0, currency);
  function readValues(values, methods, allowBlank) {
    return Object.fromEntries(methods.map(id => {
      const raw = values[id];
      const parsed = allowBlank && !raw ? 0 : parseAmount(raw);
      if (parsed === null) throw Error("Informe valores válidos para todas as formas de pagamento.");
      return [id, parsed];
    }));
  }
  async function execute(operation, payload) {
    setBusy(true); setError(""); setMessage("");
    try {
      await call(operation, payload);
      setConfirmClose(false); setValue(""); setNote(""); setCounted({}); setTab("overview");
      setMessage(operation === "open" ? "Caixa aberto." : operation === "move" ? "Movimentação registrada." : "Conferência encerrada.");
      await refresh();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  async function reload() {
    setBusy(true); setError(""); setMessage("");
    try { await refresh(); setConfirmClose(false); } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  const session = data?.session;
  const methods = data?.methods || [];
  const label = id => data?.labels?.[id] || id;
  function open(e) {
    e.preventDefault();
    try { execute("open", { requestId:crypto.randomUUID(), opening:readValues(opening, methods, true) }); }
    catch (err) { setError(err.message); }
  }
  function move(e) {
    e.preventDefault();
    const amount = parseAmount(value);
    const selectedMethod = method || (methods.includes("cash") ? "cash" : "");
    if (!amount || !selectedMethod || note.trim().length < 3) { setError("Informe forma, valor e motivo."); return; }
    execute("move", { sessionId:session.sessionId, requestId:crypto.randomUUID(), method:selectedMethod, kind, amount, note });
  }
  function close() {
    try {
      if (!counted.cash && methods.includes("cash")) throw Error("Informe o dinheiro contado, mesmo que seja zero.");
      const counts = readValues(counted, methods, true);
      const expected = Object.fromEntries(methods.map(id => [id, data.balances[id]?.expected || 0]));
      if (methods.some(id => counts[id] !== expected[id]) && note.trim().length < 3)
        throw Error("Informe o motivo da diferença antes de fechar.");
      execute("close", { sessionId:session.sessionId, counted:counts, expected, note });
    } catch (err) { setError(err.message); }
  }
  async function savePolicy(value) {
    if (busy || workspaceBusy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await run("cashPolicy", { cashRegisterRequired:value });
      if (!result?.ok || result.queued) setError(cashPolicyErrorMessage(null, connectionState()));
    } catch (err) { setError(cashPolicyErrorMessage(err, connectionState())); }
    finally { setBusy(false); }
  }
  const isOpen = session?.status === "open";
  const oldDay = isOpen && (session.businessDate || cashBusinessDate(session.openedAt)) !== cashBusinessDate();
  const tabs = [
    ["overview", Wallet, "Visão do caixa"], ["move", ArrowDownLeft, "Entrada ou retirada"],
    ["close", ClipboardCheck, "Conferir e fechar"], ["reports", History, "Relatórios"],
    ...(member?.role === "owner" ? [["settings", Settings2, "Configurações"]] : [])
  ];
  const cash = data?.balances?.cash;
  return <div className="space-y-5">
    <section className="rounded-2xl border border-current/15 bg-surface p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid size-12 place-items-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"><Banknote size={25}/></span>
          <div><h2 className="text-xl font-semibold">Caixa do dia</h2>
            <p className="mt-1 text-sm opacity-75">Abra o caixa, acompanhe o dinheiro e faça a conferência no fim do dia.</p></div>
        </div>
        <span className={"rounded-full px-3 py-1 text-sm font-semibold " + (isOpen && !oldDay
          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/15 text-amber-800 dark:text-amber-300")}>
          {oldDay ? "Aguardando fechamento anterior" : isOpen ? "Caixa aberto" : "Caixa fechado"}
        </span>
      </div>
      <nav aria-label="Ações do caixa" className="mt-5 flex flex-wrap gap-2">
        {tabs.map(([id, Icon, title]) => <button key={id} type="button" aria-pressed={tab === id}
          onClick={() => { setTab(id); setConfirmClose(false); setError(""); }}
          className={"flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold " +
            (tab === id ? "border-emerald-600 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200" : "border-current/20 hover:bg-current/5")}>
          <Icon size={18}/>{title}
        </button>)}
      </nav>
    </section>
    {error && <p role="alert" className="rounded-xl border border-rose-500/40 p-3 text-rose-700 dark:text-rose-300">{error}</p>}
    {message && <p role="status" className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300"><CheckCircle2 size={18}/>{message}</p>}
    {!data && !error && <p>Carregando caixa…</p>}
    {tab === "overview" && data && <section className="space-y-4 rounded-2xl border border-current/15 bg-surface p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">{isOpen ? "Saldos do caixa" : "Abrir caixa de hoje"}</h3>
        <Button type="button" secondary disabled={busy} onClick={reload}><RefreshCw size={16}/> Atualizar</Button>
      </div>
      {!isOpen && <form onSubmit={open} className="space-y-4">
        <p className="text-sm">Conte o dinheiro disponível para troco e informe o saldo inicial. Os demais meios podem começar em zero.</p>
        {methods.includes("cash") && <Field label="Dinheiro inicial" type="number" min="0" step="0.01"
          value={opening.cash || ""} onChange={e => setOpening(v => ({ ...v, cash:e.target.value }))}/>}
        <details className="rounded-xl border border-current/15 p-3"><summary className="cursor-pointer font-semibold">Outras formas de pagamento</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">{methods.filter(id => id !== "cash").map(id =>
            <Field key={id} label={label(id)} type="number" min="0" step="0.01" value={opening[id] || ""}
              onChange={e => setOpening(v => ({ ...v, [id]:e.target.value }))}/>)}</div>
        </details>
        <Button disabled={busy || !methods.length}><Wallet size={17}/> Abrir caixa</Button>
      </form>}
      {isOpen && <>
        <p className="text-sm opacity-75">Aberto em {new Date(session.openedAt).toLocaleString("pt-BR", { timeZone:"America/Sao_Paulo" })}</p>
        {oldDay && <p role="alert" className="rounded-xl bg-amber-500/15 p-3">Feche o caixa do dia anterior antes de abrir o de hoje.</p>}
        {cash && <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4">
          <p className="flex items-center gap-2 font-semibold"><Banknote size={20}/> Dinheiro esperado na gaveta</p>
          <p className="mt-1 text-3xl font-bold">{format(cash.expected)}</p>
          <p className="mt-2 text-xs">Inicial {format(cash.opening)} · Entradas {format(cash.income)} · Saídas {format(cash.expense)} · Reforços {format(cash.deposits)} · Retiradas {format(cash.withdrawals)}</p>
        </div>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{methods.filter(id => id !== "cash").map(id => {
          const b = data.balances[id] || {};
          return <div key={id} className="rounded-xl border border-current/15 p-3"><p className="font-semibold">{label(id)}</p>
            <p className="text-xl font-bold">{format(b.expected)}</p><p className="text-xs opacity-75">Recebido líquido de saídas registradas</p></div>;
        })}</div>
        <div className="flex flex-wrap gap-2">
          {!oldDay && <Button type="button" secondary onClick={() => setTab("move")}><ArrowDownLeft size={17}/> Registrar movimento</Button>}
          <Button type="button" onClick={() => setTab("close")}><ClipboardCheck size={17}/> Conferir e fechar</Button>
        </div>
      </>}
      {onOpenStock && <div className="rounded-xl border border-current/15 p-3">
        <p className="flex items-center gap-2 font-semibold"><PackageCheck size={19}/> Conferir mercadorias</p>
        <p className="my-2 text-sm opacity-75">Se precisar conferir produtos físicos, registre a contagem no Estoque.</p>
        <Button type="button" secondary onClick={onOpenStock}>Ir para Estoque</Button>
      </div>}
    </section>}
    {tab === "move" && <section className="space-y-4 rounded-2xl border border-current/15 bg-surface p-4 sm:p-6">
      <h3 className="text-lg font-semibold">Entrada ou retirada</h3>
      {!isOpen || oldDay ? <p>Abra o caixa de hoje para registrar movimentos.</p> : <>
        <p className="text-sm opacity-75">Use reforço para colocar dinheiro no caixa e retirada para remover valores.</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" secondary={kind !== "deposit"} onClick={() => setKind("deposit")}><ArrowDownLeft size={17}/> Reforço</Button>
          <Button type="button" secondary={kind !== "withdrawal"} onClick={() => setKind("withdrawal")}><ArrowUpRight size={17}/> Retirada</Button>
        </div>
        <form onSubmit={move} className="grid gap-3 sm:grid-cols-2">
          <Field label="Forma de pagamento"><select value={method || (methods.includes("cash") ? "cash" : "")} required onChange={e => setMethod(e.target.value)}>
            <option value="">Selecione</option>{methods.map(id => <option key={id} value={id}>{label(id)}</option>)}
          </select></Field>
          <Field label="Valor" type="number" min="0.01" step="0.01" required value={value} onChange={e => setValue(e.target.value)}/>
          <Field label="Motivo" required value={note} onChange={e => setNote(e.target.value)} placeholder="Ex.: troco para o caixa"/>
          <Button disabled={busy} type="submit">Registrar movimento</Button>
        </form>
      </>}
      {session?.movements?.map(row => <div key={row.id} className="rounded-lg border border-current/15 p-3 text-sm">
        {row.kind === "deposit" ? "Reforço" : "Retirada"} · {label(row.method)} · {format(row.amount)}<p>{row.note}</p>
      </div>)}
    </section>}
    {tab === "close" && <section className="space-y-4 rounded-2xl border border-current/15 bg-surface p-4 sm:p-6">
      <h3 className="text-lg font-semibold">Conferir e fechar o caixa</h3>
      {!isOpen ? <p>Não há caixa aberto para conferir.</p> : <>
        <p className="text-sm opacity-75">Conte o dinheiro da gaveta e confira os comprovantes de Pix e cartões. Informe zero quando não houver saldo.</p>
        <form onSubmit={e => { e.preventDefault(); setError(""); setConfirmClose(true); }} className="space-y-3">
          {methods.filter(id => id === "cash").map(id => <div key={id} className="rounded-xl border border-emerald-500/40 p-3">
            <p className="mb-2 font-semibold">Dinheiro · esperado {format(data.balances[id]?.expected)}</p>
            <Field label="Dinheiro contado" type="number" min="0" step="0.01" required value={counted[id] ?? ""}
              onChange={e => setCounted(v => ({ ...v, [id]:e.target.value }))}/>
          </div>)}
          {methods.filter(id => id !== "cash").map(id => <Field key={id} label={label(id) + " · conferido (esperado " + format(data.balances[id]?.expected) + ")"}
            type="number" min="0" step="0.01" value={counted[id] ?? ""} onChange={e => setCounted(v => ({ ...v, [id]:e.target.value }))}/>)}
          <p className="text-xs opacity-75">Campos vazios nas demais formas serão considerados zero.</p>
          <Field label="Observação ou motivo da diferença" value={note} onChange={e => setNote(e.target.value)}/>
          <Button disabled={busy} type="submit"><ClipboardCheck size={17}/> Revisar fechamento</Button>
        </form>
        {confirmClose && <div role="alertdialog" aria-label="Confirmar fechamento" className="space-y-3 rounded-xl border border-amber-500/50 p-4">
          <p className="font-semibold">Confira as diferenças antes de fechar</p>
          {methods.map(id => <p key={id} className="text-sm">{label(id)} · Diferença {format((parseAmount(counted[id]) || 0) - (data.balances[id]?.expected || 0))}</p>)}
          <div className="flex flex-wrap gap-2"><Button type="button" disabled={busy} onClick={close}>Confirmar fechamento</Button>
            <Button type="button" secondary onClick={() => setConfirmClose(false)}>Voltar</Button></div>
        </div>}
      </>}
    </section>}
    {tab === "reports" && <section className="space-y-4 rounded-2xl border border-current/15 bg-surface p-4 sm:p-6">
      <h3 className="flex items-center gap-2 text-lg font-semibold"><History size={20}/> Relatórios do caixa</h3>
      <CashClosingHistory call={call} format={format}/>
      <CashPeopleReport call={call} format={format}/>
    </section>}
    {tab === "settings" && <section className="space-y-3 rounded-2xl border border-current/15 bg-surface p-4 sm:p-6">
      <h3 className="flex items-center gap-2 text-lg font-semibold"><LockKeyhole size={20}/> Regras do caixa</h3>
      <label className="flex items-start gap-3 rounded-xl border border-current/20 p-3 text-sm">
        <input type="checkbox" className="mt-1 w-auto" checked={required} disabled={busy || workspaceBusy} onChange={e => savePolicy(e.target.checked)}/>
        <span><b>Exigir caixa aberto para funcionários</b><span className="block opacity-75">Ativado por padrão. O funcionário precisa de um caixa aberto hoje para vender e editar vendas do dia.</span></span>
      </label>
      {busy && <p role="status" className="text-sm opacity-75">Aguardando confirmação do Firebase…</p>}
    </section>}
  </div>;
}


function CashClosingHistory({ call, format }) {
  const [expanded, setExpanded] = useState(false);
  const today = cashBusinessDate();
  const first = today.slice(0, 7) + "-01";
  const last = new Date(Date.UTC(Number(today.slice(0,4)), Number(today.slice(5,7)), 0)).toISOString().slice(0,10);
  const [from, setFrom] = useState(first), [to, setTo] = useState(last);
  const [page, setPage] = useState(1), [result, setResult] = useState(null), [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    if (!expanded) return undefined;
    Promise.resolve().then(async () => {
      if (!active) return;
      setResult(null); setError("");
      if (!from || !to || from > to) { setError("Selecione um período válido."); return; }
      try {
        const data = await call("history", { from, to, page });
        if (active) setResult(data);
      } catch (err) { if (active) setError(err.message); }
    });
    return () => { active = false; };
  }, [call, from, to, page, expanded]);
  return <details onToggle={e => setExpanded(e.currentTarget.open)} className="rounded-xl border border-current/20 p-3">
    <summary className="cursor-pointer font-semibold">Fechamentos do caixa</summary>
    <div className="mt-3 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="De" type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(1); }} />
        <Field label="Até" type="date" value={to} onChange={e => { setTo(e.target.value); setPage(1); }} />
      </div>
      {error && <p role="alert">{error}</p>}
      {!result && !error && <p>Consultando fechamentos…</p>}
      {result && <>
        <p className="text-sm font-semibold">Resumo do período · {result.total} fechamento(s)</p>
        {Object.entries(result.summary).map(([id, row]) => <p key={id} className="text-sm">
          {row.label} · Esperado {format(row.expected)} · Contado {format(row.counted)} · Diferença {format(row.difference)}
        </p>)}
        {!result.total && <p>Nenhum fechamento neste período.</p>}
        {result.history.map(row => <details key={row.sessionId} className="rounded-lg border border-current/15 p-2">
          <summary className="cursor-pointer">Fechamento · {new Date(row.closedAt).toLocaleString("pt-BR", { timeZone:"America/Sao_Paulo" })}</summary>
          {Object.keys(row.counted || {}).map(id => <p key={id} className="text-sm">
            {row.labels?.[id] || id} · Contado {format(row.counted[id])} · Diferença {format(row.difference?.[id])}
          </p>)}
          {row.note && <p>{row.note}</p>}
        </details>)}
        {result.pages > 1 && <div className="flex items-center gap-3">
          <Button type="button" secondary disabled={page <= 1} onClick={() => setPage(p => p-1)}>Anterior</Button>
          <span>{page} / {result.pages}</span>
          <Button type="button" secondary disabled={page >= result.pages} onClick={() => setPage(p => p+1)}>Próxima</Button>
        </div>}
      </>}
    </div>
  </details>;
}

function CashPeopleReport({ call, format }) {
  const today = cashBusinessDate();
  const [from, setFrom] = useState(today.slice(0,7) + "-01"), [to, setTo] = useState(
    new Date(Date.UTC(Number(today.slice(0,4)), Number(today.slice(5,7)), 0)).toISOString().slice(0,10));
  const [result, setResult] = useState(null), [person, setPerson] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  async function search(e) {
    e.preventDefault(); setBusy(true); setError(""); setResult(null); setPerson("");
    try { setResult(await call("report", { from, to })); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <details className="rounded-xl border border-current/20 p-3">
    <summary className="flex cursor-pointer items-center gap-2 font-semibold"><Users size={19}/> Movimentações por funcionário</summary>
    <div className="mt-3 space-y-3">
      <p className="text-sm opacity-75">Vendas concluídas são atribuídas ao vendedor original. Alterações, cancelamentos e movimentos manuais aparecem no responsável pela ação.</p>
      <form onSubmit={search} className="grid gap-3 sm:grid-cols-3">
        <Field label="De" type="date" required value={from} onChange={e => setFrom(e.target.value)}/>
        <Field label="Até" type="date" required min={from} value={to} onChange={e => setTo(e.target.value)}/>
        <Button disabled={busy || from > to}>Consultar equipe</Button>
      </form>
      {error && <p role="alert">{error}</p>}
      {result && <>
        <Field label="Funcionário"><select value={person} onChange={e => setPerson(e.target.value)}>
          <option value="">Toda a equipe</option>{result.rows.map(row => <option key={row.uid} value={row.uid}>{row.name}</option>)}
        </select></Field>
        {!result.rows.length && <p>Nenhuma movimentação encontrada.</p>}
        {result.rows.filter(row => !person || row.uid === person).map(row => <article key={row.uid} className="space-y-2 rounded-xl border border-current/15 p-3">
          <h4 className="font-semibold">{row.name}</h4>
          <p className="text-sm">{row.sales} venda(s) · {row.edits} edição(ões) · {row.cancelled} cancelamento(s)</p>
          {Object.entries(row.payments).map(([id, amount]) => <p key={id} className="text-sm">{result.labels[id] || id} · {format(amount)}</p>)}
          <p className="text-sm">Reforços {format(row.deposits)} · Retiradas {format(row.withdrawals)}</p>
          {row.events?.length > 0 && <details><summary className="cursor-pointer text-sm font-semibold">Ver atividades recentes</summary>
            {row.events.map((event, i) => <p key={i} className="border-t border-current/10 py-2 text-sm">
              {event.kind} · {new Date(event.date).toLocaleString("pt-BR", { timeZone:"America/Sao_Paulo" })}{event.amount !== undefined && " · " + format(event.amount)}
            </p>)}
            {row.eventCount > row.events.length && <p className="text-xs">Exibindo as 50 atividades mais recentes.</p>}
          </details>}
        </article>)}
      </>}
    </div>
  </details>;
}
