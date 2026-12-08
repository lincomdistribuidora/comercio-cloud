import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Card, Button } from "./ui";

const COLLECTIONS = [
  ["products", "Produtos"],
  ["customers", "Clientes"],
  ["suppliers", "Fornecedores"],
  ["sales", "Vendas"],
  ["movements", "Movimentações de estoque"],
  ["entries", "Lançamentos financeiros"],
  ["customerLedger", "Contas de clientes"],
  ["employeeLedger", "Vales e pagamentos de funcionários"],
  ["receipts", "Notas de entrada"],
  ["tables", "Mesas e comandas"],
  ["menus", "Cardápios"],
  ["imports", "Histórico de importações"],
  ["employees", "Cadastros de funcionários"],
  ["migrationState", "Estado da migração antiga"],
];
const initialSelection = () => Object.fromEntries(COLLECTIONS.map(([key]) => [key, { mode: "all", ids: [] }]));


/** Limpeza real no Firestore. A conta e o vínculo do proprietário são protegidos no backend. */
export function DataCleanup({ tenantId, tenantName, run, onComplete }) {
  const [counts, setCounts] = useState(null);
  const [selection, setSelection] = useState(initialSelection);
  const [active, setActive] = useState("");
  const [page, setPage] = useState(null);
  const [cursorStack, setCursorStack] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [review, setReview] = useState(false);
  const [result, setResult] = useState(null);
  const runRef = useRef(run);
  useLayoutEffect(() => { runRef.current = run; }, [run]);

  const loadSummary = useCallback(async (isActive = () => true) => {
    setBusy(true);
    setError("");
    try {
      const response = await runRef.current("tenantData", { action: "summary" });
      if (!isActive()) return;
      if (response && response.counts) setCounts(response.counts);
      else setError("Não foi possível carregar as tabelas. Verifique sua autorização e tente novamente.");
    } catch (cause) {
      if (isActive()) setError(cause.message || "Não foi possível carregar as tabelas.");
    } finally {
      if (isActive()) setBusy(false);
    }
  }, []);
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => { if (active) void loadSummary(() => active); }, 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [loadSummary, tenantId]);

  async function openCollection(name) {
    setActive(name);
    setPage(null);
    setCursorStack([]);
    setBusy(true);
    setError("");
    const response = await run("tenantData", { action: "page", collection: name });
    if (response && response.records) setPage(response);
    else setError("Não foi possível carregar os registros desta tabela.");
    setBusy(false);
  }
  async function nextPage() {
    if (!page?.nextCursor) return;
    setCursorStack((old) => [...old, page.nextCursor]);
    setBusy(true);
    const response = await run("tenantData", { action: "page", collection: active, cursor: page.nextCursor });
    if (response?.records) setPage(response);
    else setError("Não foi possível carregar a próxima página.");
    setBusy(false);
  }
  async function previousPage() {
    if (!cursorStack.length) return;
    const stack = cursorStack.slice(0, -1);
    setCursorStack(stack);
    const cursor = stack.at(-1) || null;
    setBusy(true);
    const response = await run("tenantData", { action: "page", collection: active, cursor });
    if (response?.records) setPage(response);
    else setError("Não foi possível voltar à página anterior.");
    setBusy(false);
  }
  function setMode(name, mode) {
    setSelection((old) => ({ ...old, [name]: { mode, ids: [] } }));
    setReview(false);
  }
  function toggleRecord(name, id, checked) {
    setSelection((old) => {
      const current = old[name] || { mode: "all", ids: [] };
      const ids = new Set(current.ids);
      let mode = current.mode;
      if (mode === "all" || mode === "except") {
        mode = "except";
        checked ? ids.delete(id) : ids.add(id);
      } else {
        mode = "selected";
        checked ? ids.add(id) : ids.delete(id);
      }
      return { ...old, [name]: { mode, ids: [...ids] } };
    });
    setReview(false);
  }
  function isSelected(name, id) {
    const current = selection[name] || { mode: "all", ids: [] };
    return current.mode === "all" || (current.mode === "except" && !current.ids.includes(id)) ||
      (current.mode === "selected" && current.ids.includes(id));
  }
  const selectedCounts = useMemo(() => Object.fromEntries(COLLECTIONS.map(([name]) => {
    const count = counts?.[name] || 0;
    const current = selection[name] || { mode: "all", ids: [] };
    return [name, current.mode === "all" ? count : current.mode === "except" ? Math.max(0, count - current.ids.length) : current.mode === "selected" ? current.ids.length : 0];
  })), [counts, selection]);
  const totalSelected = Object.values(selectedCounts).reduce((sum, count) => sum + count, 0);

  async function executeDelete() {
    setBusy(true);
    setError("");
    const selections = Object.fromEntries(Object.entries(selection).filter(([, value]) => value.mode !== "none"));
    const response = await run("tenantData", { action: "delete", confirmation, selections });
    if (response?.ok) {
      setResult(response);
      setCounts(null);
      setSelection(initialSelection());
      setActive("");
      setPage(null);
      setConfirmation("");
      setReview(false);
      await loadSummary();
      await onComplete?.();
    } else setError("A exclusão não foi concluída. Nenhum sucesso será presumido; confira a mensagem do sistema e tente novamente.");
    setBusy(false);
  }

  return (
    <div className="space-y-5">
      <Card title="Limpeza permanente de dados">
        <p className="mb-3 text-sm">Estabelecimento: <b>{tenantName}</b></p>
        <p className="mb-4 text-sm text-red-700 dark:text-red-300">
          Exclusão permanente no banco de dados. A conta de acesso do proprietário, seu vínculo com a empresa e as configurações essenciais do estabelecimento são protegidos no servidor. Contas de autenticação de funcionários não são apagadas; somente seus vínculos e cadastros nesta empresa podem ser removidos.
        </p>
        <div className="space-y-3">
          {COLLECTIONS.map(([name, label]) => {
            const selected = selectedCounts[name] || 0;
            const total = counts?.[name] || 0;
            
            return (
              <section key={name} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{label}</h3>
                    <p className="text-xs text-slate-500">{counts ? total + " registro(s) • " + selected + " selecionado(s)" : "Contando registros…"}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button secondary disabled={busy || !total} onClick={() => setMode(name, "all")}>Todos</Button>
                    <Button secondary disabled={busy || !total} onClick={() => setMode(name, "none")}>Desmarcar todos</Button>
                    <Button secondary disabled={busy || !total} onClick={() => openCollection(name)}>Selecionar registros</Button>
                  </div>
                </div>
                {active === name && page && (
                  <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-700">
                    <p className="mb-2 text-xs text-slate-500">Página com até 100 registros. Os registros fora desta página continuam selecionados conforme a opção da tabela.</p>
                    <div className="max-h-72 space-y-2 overflow-y-auto">
                      {page.records.map((record) => (
                        <label key={record.id} className="flex items-start gap-3 text-sm">
                          <input type="checkbox" className="mt-1" checked={isSelected(name, record.id)} onChange={(event) => toggleRecord(name, record.id, event.target.checked)} />
                          <span className="min-w-0 break-words">{record.label}<span className="block text-xs text-slate-500">{record.id}</span></span>
                        </label>
                      ))}
                      {!page.records.length && <p className="text-sm text-slate-500">Nenhum registro nesta tabela.</p>}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <Button secondary disabled={busy || !cursorStack.length} onClick={previousPage}>Anterior</Button>
                      <span className="text-xs text-slate-500">{page.records.length} nesta página • {page.total} no total</span>
                      <Button secondary disabled={busy || !page.nextCursor} onClick={nextPage}>Próxima</Button>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
        <div className="mt-5 rounded-xl bg-slate-100 p-4 dark:bg-slate-800">
          <p className="font-semibold">Resumo da seleção</p>
          <p className="mt-1 text-sm">{totalSelected.toLocaleString("pt-BR")} registro(s) selecionado(s) em {Object.values(selectedCounts).filter((n) => n > 0).length} tabela(s).</p>
        </div>
        <label className="mt-4 block text-sm font-medium" htmlFor="delete-confirmation">Digite APAGAR DADOS para habilitar a revisão final</label>
        <input id="delete-confirmation" className="mt-2 w-full rounded-xl border border-slate-300 bg-transparent p-3 dark:border-slate-700" value={confirmation} onChange={(event) => { setConfirmation(event.target.value); setReview(false); }} autoComplete="off" />
        {!review ? (
          <Button disabled={busy || !totalSelected || confirmation !== "APAGAR DADOS"} onClick={() => setReview(true)} className="mt-4">Revisar exclusão</Button>
        ) : (
          <div className="mt-4 space-y-3 rounded-xl border border-red-300 p-4 dark:border-red-800">
            <p className="font-semibold text-red-700 dark:text-red-300">Última confirmação: serão excluídos permanentemente {totalSelected.toLocaleString("pt-BR")} registro(s) de {tenantName}.</p>
            <p className="text-sm">Confira a seleção acima. Esta ação não pode ser desfeita.</p>
            <div className="flex flex-wrap gap-3">
              <Button secondary disabled={busy} onClick={() => setReview(false)}>Voltar</Button>
              <Button disabled={busy} onClick={executeDelete}>Confirmar exclusão permanente</Button>
            </div>
          </div>
        )}
        {busy && <p role="status" className="mt-3 text-sm">Processando. Aguarde até a conclusão…</p>}
        {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
        {result && <p role="status" className="mt-3 text-sm text-brand">Exclusão concluída: {result.total} registro(s) removido(s). Confira a contagem atualizada antes de importar novamente.</p>}
      </Card>
    </div>
  );
}
