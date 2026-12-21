import { cashBusinessDate } from "../../functions/src/domain/cashPolicy.js";
import { useCallback, useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { firebase, isFirebase } from "../infrastructure/firebase";
import { money } from "../pages/shared";
import { Button, Card, Field } from "./ui";

function parseAmount(value) {
  const text = String(value ?? "").trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  const n = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(n) && n <= 1e11 ? n : null;
}

/** A conferência usa saldos do servidor e exige conexão para evitar caixas concorrentes. */
export function CashRegister({ tenantId, currency = "BRL", settings, member, run, busy:workspaceBusy }) {
  const [required, setRequired] = useState(settings?.cashRegisterRequired !== false);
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
    if (!isFirebase) throw Error("O controle de caixa exige o Firebase conectado.");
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
      setConfirmClose(false); setValue(""); setNote(""); setCounted({});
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
    if (!amount || !method || note.trim().length < 3) { setError("Informe forma, valor e motivo."); return; }
    execute("move", { sessionId:session.sessionId, requestId:crypto.randomUUID(), method, kind, amount, note });
  }
  function close() {
    try {
      const counts = readValues(counted, methods, false);
      const expected = Object.fromEntries(methods.map(id => [id, data.balances[id]?.expected || 0]));
      if (methods.some(id => counts[id] !== expected[id]) && note.trim().length < 3)
        throw Error("Informe o motivo da diferença antes de fechar.");
      execute("close", { sessionId:session.sessionId, counted:counts, expected, note });
    } catch (err) { setError(err.message); }
  }
  async function savePolicy(value) {
    const previous = required;
    setRequired(value); setError("");
    try {
      const result = await run("cashPolicy", { cashRegisterRequired:value });
      if (!result || result.queued) { setRequired(previous); setError("Conecte-se para salvar a configuração do caixa."); }
    } catch (err) { setRequired(previous); setError(err.message); }
  }
  return <Card title="Controle de caixa" collapsible description="Abertura, movimentações e conferência por forma de pagamento.">
    <div className="space-y-4">
      {member?.role === "owner" && <label className="flex items-start gap-3 rounded-xl border border-current/20 p-3 text-sm">
        <input type="checkbox" className="mt-1 w-auto" checked={required} disabled={workspaceBusy}
          onChange={e => savePolicy(e.target.checked)} />
        <span><b>Exigir caixa aberto para funcionários</b><span className="block text-xs opacity-75">
          Ativado por padrão. Funcionários só podem vender e editar vendas do caixa aberto no dia.
        </span></span>
      </label>}
      <p className="text-xs opacity-75">Valores das entradas financeiras pagas com forma de pagamento registrada desde a abertura. Cartões representam recebimentos registrados, antes de taxas e repasses.</p>
      <Button type="button" secondary disabled={busy} onClick={reload}>Atualizar saldos</Button>
      {error && <p role="alert" className="text-sm text-rose-600 dark:text-rose-300">{error}</p>}
      {message && <p role="status" className="text-sm text-emerald-600">{message}</p>}
      {!data && !error && <p>Carregando caixa…</p>}
      {data && session?.status !== "open" && <form onSubmit={open} className="space-y-3">
        <h3 className="font-semibold">Abrir caixa</h3>
        <p className="text-sm">Informe o saldo inicial de cada forma. Campos vazios começam em zero.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{methods.map(id =>
          <Field key={id} label={label(id)} type="number" min="0" step="0.01" value={opening[id] || ""}
            onChange={e => setOpening(v => ({ ...v, [id]:e.target.value }))} />)}</div>
        <Button disabled={busy}>Abrir caixa</Button>
      </form>}
      {session?.status === "open" && <>
        <p className="text-sm font-semibold">Caixa aberto · {new Date(session.openedAt).toLocaleString("pt-BR", { timeZone:"America/Sao_Paulo" })}</p>
        {(session.businessDate || cashBusinessDate(session.openedAt)) !== cashBusinessDate() &&
          <p role="alert" className="text-sm text-amber-700 dark:text-amber-300">O caixa do dia anterior precisa ser fechado antes de abrir o caixa de hoje.</p>}
        <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead><tr>{["Forma", "Inicial", "Entradas", "Saídas", "Reforços", "Retiradas", "Esperado"].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead>
          <tbody>{methods.map(id => { const b = data.balances[id] || {};
            return <tr key={id} className="border-t border-current/15">
              <th className="p-2">{label(id)}</th>{["opening","income","expense","deposits","withdrawals","expected"].map(k =>
                <td key={k} className="whitespace-nowrap p-2">{format(b[k])}</td>)}
            </tr>; })}</tbody>
        </table></div>
        <form onSubmit={move} className="grid gap-3 rounded-xl border border-current/15 p-3 sm:grid-cols-2">
          <Field label="Movimentação"><select value={kind} onChange={e => setKind(e.target.value)}>
            <option value="deposit">Reforço</option><option value="withdrawal">Retirada</option>
          </select></Field>
          <Field label="Forma"><select value={method} required onChange={e => setMethod(e.target.value)}>
            <option value="">Selecione</option>{methods.map(id => <option key={id} value={id}>{label(id)}</option>)}
          </select></Field>
          <Field label="Valor" type="number" min="0.01" step="0.01" required value={value} onChange={e => setValue(e.target.value)} />
          <Field label="Motivo" required value={note} onChange={e => setNote(e.target.value)} />
          <Button disabled={busy}>Registrar movimentação</Button>
        </form>
        {session.movements?.length > 0 && <details><summary className="cursor-pointer font-semibold">Movimentações manuais ({session.movements.length})</summary>
          {session.movements.map(row => <p key={row.id} className="py-1 text-sm">{row.kind === "deposit" ? "Reforço" : "Retirada"} · {label(row.method)} · {format(row.amount)} · {row.note}</p>)}
        </details>}
        <form onSubmit={e => { e.preventDefault(); setError(""); setConfirmClose(true); }} className="space-y-3">
          <h3 className="font-semibold">Conferência</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{methods.map(id =>
            <Field key={id} label={label(id) + " · contado"} type="number" min="0" step="0.01" required
              value={counted[id] ?? ""} onChange={e => setCounted(v => ({ ...v, [id]:e.target.value }))} />)}</div>
          <Field label="Observação da conferência" value={note} onChange={e => setNote(e.target.value)} />
          <Button disabled={busy}>Revisar fechamento</Button>
        </form>
        {confirmClose && <div role="alertdialog" aria-modal="false" aria-label="Confirmar fechamento" className="space-y-3 rounded-xl border border-amber-500/50 p-4">
          <p>Confirma o fechamento com os valores contados?</p>
          {methods.map(id => <p key={id} className="text-sm">{label(id)} · Diferença {format((parseAmount(counted[id]) || 0) - (data.balances[id]?.expected || 0))}</p>)}
          <div className="flex gap-2"><Button type="button" disabled={busy} onClick={close}>Confirmar fechamento</Button>
            <Button type="button" secondary onClick={() => setConfirmClose(false)}>Voltar</Button></div>
        </div>}
      </>}
      <CashClosingHistory call={call} format={format} />
    </div>
  </Card>;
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
