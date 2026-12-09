import { useCallback, useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { Button, Card } from "../components/ui";

const moneyDate = value => value ? new Date(value).toLocaleString("pt-BR") : "Data indisponível";

export function PaymentAdministration() {
  const [config, setConfig] = useState({ payoutMode: "central_wallet", fallbackMode: "central_wallet", fallbackEnabled: true, marketplaceStatus: "not_connected" });
  const [audit, setAudit] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await httpsCallable(firebase.functions, "paymentAdministration")({ action: "get" });
      setConfig(data.config);
      setAudit(data.audit || []);
    } catch (e) { setError(e.message || "Não foi possível carregar as configurações financeiras."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(reload, 0);
    return () => window.clearTimeout(timer);
  }, [reload]);

  async function save(event) {
    event.preventDefault();
    setSaving(true); setError(""); setNotice("");
    try {
      const { data } = await httpsCallable(firebase.functions, "paymentAdministration")({
        action: "save",
        config: { payoutMode: config.payoutMode, fallbackEnabled: true },
      });
      setConfig(current => ({ ...current, ...data.config }));
      setNotice("Configuração salva e registrada na auditoria.");
      await reload();
    } catch (e) { setError(e.message || "Não foi possível salvar a configuração."); }
    finally { setSaving(false); }
  }

  return <Card title="Recebimentos, repasses e auditoria financeira">
    <p className="text-sm text-slate-600 dark:text-slate-300">Defina como os valores recebidos pela Órbita serão destinados. A configuração é exclusiva da administração da plataforma e toda alteração fica registrada com responsável e horário.</p>
    {loading ? <p role="status" className="mt-4 text-sm">Carregando configuração financeira…</p> : <form onSubmit={save} className="mt-5 space-y-4">
      <fieldset className="space-y-3">
        <legend className="font-semibold">Modalidade padrão de recebimento</legend>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <input type="radio" name="payoutMode" value="central_wallet" checked={config.payoutMode === "central_wallet"} onChange={() => setConfig(current => ({ ...current, payoutMode: "central_wallet" }))}/>
          <span><b>Centralizar na conta Mercado Pago da Órbita</b><span className="mt-1 block text-sm text-slate-600 dark:text-slate-300">Padrão recomendado. A Órbita recebe os pagamentos e mantém comissões e obrigações em ledger para conciliação e repasse posterior.</span></span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <input type="radio" name="payoutMode" value="automatic_split" checked={config.payoutMode === "automatic_split"} onChange={() => setConfig(current => ({ ...current, payoutMode: "automatic_split" }))}/>
          <span><b>Divisão automática pelo Mercado Pago</b><span className="mt-1 block text-sm text-slate-600 dark:text-slate-300">Opção disponível para configuração. Só poderá operar depois da conexão OAuth das contas recebedoras e da validação dos requisitos do Mercado Pago.</span></span>
        </label>
      </fieldset>
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
        <b>Contingência obrigatória:</b> se a divisão automática falhar ou não estiver habilitada, o fluxo deverá manter 100% do recebimento na conta da Órbita, sem marcar o repasse como concluído. A falha deverá ser registrada com horário, etapa, motivo, responsável, valor e tarifa quando disponíveis.
      </div>
      <p className="text-sm">Estado da conexão Marketplace: <b>{config.marketplaceStatus === "connected" ? "Conectada" : "Ainda não conectada"}</b>. A seleção da divisão automática não ativa a integração nem inicia transferências.</p>
      <div className="flex flex-wrap gap-3"><Button disabled={saving}>{saving ? "Salvando…" : "Salvar configuração"}</Button><Button type="button" secondary disabled={loading || saving} onClick={reload}>Atualizar auditoria</Button></div>
    </form>}
    {notice && <p role="status" className="mt-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</p>}
    {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
    <div className="mt-6">
      <h3 className="font-semibold">Histórico de alterações</h3>
      {!audit.length ? <p className="mt-2 text-sm text-slate-500">Nenhuma alteração registrada ainda.</p> : <div className="mt-3 space-y-2">
        {audit.map(item => <article key={item.id} className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700">
          <p className="font-semibold">{item.event === "configuration_changed" ? "Configuração financeira alterada" : item.event}</p>
          <p className="mt-1">{item.message}</p>
          <p className="mt-2 text-xs text-slate-500">{moneyDate(item.createdAt)} · {item.actorEmail || item.actorUid || "Responsável não identificado"}</p>
          {(item.stage || item.errorCode || item.reference || item.amountCents != null || item.gatewayFeeCents != null || item.fallbackApplied) && <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{[item.stage && "Etapa: " + item.stage, item.errorCode && "Código: " + item.errorCode, item.reference && "Referência: " + item.reference, item.amountCents != null && "Valor: " + (item.amountCents / 100).toLocaleString("pt-BR", {style:"currency",currency:"BRL"}), item.gatewayFeeCents != null && "Tarifa: " + (item.gatewayFeeCents / 100).toLocaleString("pt-BR", {style:"currency",currency:"BRL"}), item.fallbackApplied && "Contingência centralizada aplicada"].filter(Boolean).join(" · ")}</p>}
        </article>)}
      </div>}
      <p className="mt-3 text-xs text-slate-500">Exibindo até 50 registros mais recentes. Os registros são gravados pelo servidor e não podem ser alterados pelo formulário administrativo.</p>
    </div>
  </Card>;
}
