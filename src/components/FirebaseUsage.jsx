import { useEffect, useRef, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { repository } from "../application/repository";
import { calculateUsageCharge, USAGE_RATE_LABELS } from "../domain/usagePricing";
import { Card, Field, Button } from "./ui";

const fields = [
  ["functionCalls", "Chamadas de Functions"],
  ["firestoreReads", "Leituras registradas"],
  ["firestoreWrites", "Escritas registradas"],
  ["metaCalls", "Consultas à Meta"],
  ["responseBytes", "Bytes de resposta"],
  ["durationMs", "Tempo observado (ms)"],
  ["failures", "Falhas"],
];
const initialRates = {
  firestoreReads: "",
  firestoreWrites: "",
  functionCalls: "",
  metaCalls: "",
  responseBytes: "",
};
const money = cents => (cents / 100).toLocaleString("pt-BR", {style:"currency", currency:"BRL", maximumFractionDigits:2});
const pricingCache = new Map();
const pricingRequests = new Map();
const PRICING_CACHE_TTL_MS = 30_000;
function loadPricing(tenantId, uid) {
  const key = `${uid || "anonymous"}:${tenantId}`;
  const cached = pricingCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.value);
  if (pricingRequests.has(key)) return pricingRequests.get(key);
  const request = httpsCallable(firebase.functions, "usagePricingConfig")({tenantId})
    .then(({data}) => { pricingCache.set(key,{value:data,expiresAt:Date.now()+PRICING_CACHE_TTL_MS}); return data; })
    .finally(() => { if (pricingRequests.get(key) === request) pricingRequests.delete(key); });
  pricingRequests.set(key,request);
  return request;
}

/** Mostra medição operacional e estimativa baseada na tabela definida pela administração. */
export function FirebaseUsage({ tenantId, user, platform, loadPlatform }) {
  const request = useRef(0);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [selected, setSelected] = useState(tenantId);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pricing, setPricing] = useState(null);
  const [pricingError, setPricingError] = useState("");
  const [rates, setRates] = useState(initialRates);
  const [invoiceFee, setInvoiceFee] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("card");
  const [savingPricing, setSavingPricing] = useState(false);
  const [pricingNotice, setPricingNotice] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSelected(tenantId);
      setReport(null);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [tenantId]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      request.current++;
      setReport(null);
      setBusy(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [month, selected]);
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setPricing(null);
      setPricingError("");
      loadPricing(selected,user?.uid)
      .then((data) => {
        if (!active) return;
        setPricing(data);
        setRates(Object.fromEntries(Object.keys(initialRates).map(key => [key, data.rates?.[key] == null ? "" : String(data.rates[key])])));
        setInvoiceFee(data.invoiceFeeCents == null ? "" : String(data.invoiceFeeCents));
      })
      .catch(e => { if (active) setPricingError(e.message); });
    }, 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [selected, user?.uid]);

  async function load() {
    const current = ++request.current;
    setBusy(true);
    setError("");
    try {
      const result = await repository.usageReport(selected, month);
      if (current === request.current) setReport(result);
    } catch (e) {
      if (current === request.current) setError(e.message);
    } finally {
      if (current === request.current) setBusy(false);
    }
  }
  async function savePricing(event) {
    event.preventDefault();
    setSavingPricing(true);
    setPricingNotice("");
    setPricingError("");
    try {
      const payload = {
        rates: Object.fromEntries(Object.keys(initialRates).map(key => [key, rates[key] === "" ? null : Number(rates[key])])),
        invoiceFeeCents: invoiceFee === "" ? 0 : Number(invoiceFee),
      };
      const {data} = await httpsCallable(firebase.functions, "usagePricingConfig")({action:"save", pricing:payload});
      pricingCache.clear();
      pricingCache.set(`${user?.uid || "anonymous"}:${selected}`,{value:data,expiresAt:Date.now()+PRICING_CACHE_TTL_MS});
      setPricing(data);
      setPricingNotice("Tabela de preços salva. Novos cálculos usarão esta versão.");
    } catch (e) {
      setPricingError(e.message);
    } finally {
      setSavingPricing(false);
    }
  }

  const charge = report && pricing
    ? calculateUsageCharge({totals:report.totals, rates:pricing.rates, invoiceFeeCents:pricing.invoiceFeeCents || 0, paymentMethod})
    : null;
  const formatNumber = value => Number(value || 0).toLocaleString("pt-BR");

  return (
    <div className="space-y-6">
      <Card title="Meu Consumo e Custos">
        <p className="text-sm">
          Consulte o consumo operacional atribuído a este estabelecimento. A medição atual cobre apenas os caminhos instrumentados nesta versão e não representa, sozinha, a fatura completa do Google Cloud. Custos compartilhados e itens ainda não medidos permanecem fora do cálculo.
        </p>
        <div className="my-5 flex flex-wrap items-end gap-4">
          <Field label="Mês (UTC)" type="month" value={month} onChange={e => setMonth(e.target.value)}/>
          {user?.platformAdmin && <Field label="Empresa">
            <select value={selected} onChange={e => setSelected(e.target.value)}>
              <option value={tenantId}>Empresa atual</option>
              {platform?.filter(p => p.id !== tenantId).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>}
          <Button disabled={busy || !month} onClick={load}>{busy ? "Consultando…" : "Consultar consumo"}</Button>
          {user?.platformAdmin && <Button secondary onClick={loadPlatform}>Carregar empresas</Button>}
        </div>
        {error && <p role="alert">{error}</p>}
        {report && <>
          <div className="grid gap-4 sm:grid-cols-3">
            {fields.map(([key,label]) => <div key={key}><p className="text-sm text-slate-500">{label}</p><b className="text-2xl">{formatNumber(report.totals[key])}</b></div>)}
          </div>
          <h3 className="mb-3 mt-6 font-semibold">Usuários e acessos públicos</h3>
          <p className="mb-3 text-sm">Até 100 atores com mais chamadas no mês. Acessos públicos são atribuídos à empresa, sem identificar o visitante como proprietário.</p>
          <div className="overflow-auto"><table className="w-full text-sm"><thead><tr>{["Usuário / origem", ...fields.map(([,label])=>label)].map(label=><th className="p-2 text-left" key={label}>{label}</th>)}</tr></thead>
            <tbody>{report.actors.map(actor=><tr key={actor.id}><td className="break-all p-2">{actor.uid || "Acessos públicos"}</td>{fields.map(([key])=><td className="p-2" key={key}>{formatNumber(actor[key])}</td>)}</tr>)}</tbody>
          </table></div>
          {!report.actors.length && <p className="mt-3">Nenhum consumo registrado neste mês.</p>}
        </>}
      </Card>

      <Card title="Cálculo de consumo adicional">
        {pricingError && <p role="alert" className="mb-3">{pricingError}</p>}
        {!pricing && !pricingError && <p>Carregando tabela de preços…</p>}
        {pricing && <>
          <p className="text-sm">Os valores abaixo são definidos pela administração. O cliente não pode alterar sua própria tarifa. Tarifas não configuradas são exibidas como pendentes e bloqueiam a emissão de cobrança por consumo.</p>
          {user?.platformAdmin && <form onSubmit={savePricing} className="mt-5 space-y-4">
            <h3 className="font-semibold">Tabela administrativa (centavos por unidade)</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              {Object.entries(USAGE_RATE_LABELS).map(([key,label])=><Field key={key} label={`Centavos ${label}`} type="number" min="0" step="1" value={rates[key] ?? ""} onChange={e=>setRates(current=>({...current,[key]:e.target.value}))}/>)}
              <Field label="Tarifa de emissão do boleto (centavos)" type="number" min="0" step="1" value={invoiceFee} onChange={e=>setInvoiceFee(e.target.value)}/>
            </div>
            <Button disabled={savingPricing}>{savingPricing ? "Salvando…" : "Salvar tabela de preços"}</Button>
            {pricingNotice && <p role="status">{pricingNotice}</p>}
          </form>}
          <div className="mt-5 rounded-xl border p-4">
            <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold">Estimativa do mês consultado</h3><label className="text-sm">Meio de cobrança<select className="ml-2 rounded border bg-transparent p-2" value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}><option value="card">Cartão</option><option value="pix">Pix</option><option value="boleto">Boleto</option></select></label></div>
            {!report && <p className="mt-3 text-sm text-slate-500">Consulte um mês para visualizar os valores calculados.</p>}
            {charge && <>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div><p className="text-xs text-slate-500">Consumo estimado</p><p className="text-xl font-semibold">{money(charge.usageCents)}</p></div>
                <div><p className="text-xs text-slate-500">Emissão do boleto</p><p className="text-xl font-semibold">{money(charge.invoiceFeeCents)}</p></div>
                <div><p className="text-xs text-slate-500">Total estimado</p><p className="text-xl font-semibold">{charge.complete ? money(charge.totalCents) : "Pendente de tarifas"}</p></div>
              </div>
              {!charge.complete && <p className="mt-3 text-sm text-amber-700">Faltam preços para: {charge.unpricedFields.join(", ")}. Nenhuma cobrança pode ser fechada com a tabela incompleta.</p>}
              {charge.complete && <ul className="mt-4 space-y-1 text-sm">{charge.lines.map(line=><li key={line.field}>{line.field}: {formatNumber(line.quantity)} unidades · {money(line.amountCents)}</li>)}</ul>}
            </>}
          </div>
          <p className="mt-4 text-xs text-slate-500">Esta versão ainda não emite faturas automaticamente. A cobrança só deverá ser habilitada após conciliar medição com Google Cloud Billing, custos compartilhados, créditos, franquias e regras comerciais. Duração observada não é convertida em custo de CPU.</p>
        </>}
      </Card>
    </div>
  );
}
