import { useEffect, useRef, useState } from "react";
import { repository } from "../application/repository";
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
  responseBytes: "",
};
/** Estimativa parcial configurável. Tempo observado não é tempo de computação faturado. */
export function partialCost(totals, rates) {
  const valid = Object.values(rates).some((v) => v !== "");
  if (!valid) return null;
  return (
    ["firestoreReads", "firestoreWrites", "functionCalls"].reduce(
      (sum, k) =>
        sum +
        ((totals[k] || 0) * Math.max(0, Number(rates[k]) || 0)) / 1_000_000,
      0,
    ) +
    ((totals.responseBytes || 0) / 1_000_000_000) *
      Math.max(0, Number(rates.responseBytes) || 0)
  );
}
export function FirebaseUsage({ tenantId, user, platform, loadPlatform }) {
  const request = useRef(0);
  const [month, setMonth] = useState(() =>
      new Date().toISOString().slice(0, 7),
    ),
    [selected, setSelected] = useState(tenantId),
    [report, setReport] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [rates, setRates] = useState(initialRates);
  useEffect(() => {
    setSelected(tenantId);
    setReport(null);
  }, [tenantId]);
  useEffect(() => {
    request.current++;
    setReport(null);
    setBusy(false);
  }, [month, selected]);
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
  const estimate = report ? partialCost(report.totals, rates) : null;
  const money = (v) =>
    new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      maximumFractionDigits: 6,
    }).format(v);
  return (
    <div className="space-y-6">
      <Card title="Consumo por empresa e usuário">
        <p className="text-sm">
          Contadores operacionais dos caminhos Firebase instrumentados nesta
          versão, separados por mês UTC. Não representam a fatura completa do
          Google Cloud. Custos de computação, armazenamento, autenticação e
          serviços compartilhados não estão incluídos.
        </p>
        <div className="my-5 flex flex-wrap gap-4 items-end">
          <Field
            label="Mês (UTC)"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
          {user?.platformAdmin && (
            <Field label="Empresa">
              <select
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
              >
                <option value={tenantId}>Empresa atual</option>
                {platform
                  ?.filter((p) => p.id !== tenantId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </Field>
          )}
          <Button disabled={busy || !month} onClick={load}>
            {busy ? "Consultando…" : "Consultar consumo"}
          </Button>
          {user?.platformAdmin && (
            <Button secondary onClick={loadPlatform}>
              Carregar empresas da plataforma
            </Button>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
        {report && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              {fields.map(([k, label]) => (
                <div key={k}>
                  <p className="text-sm">{label}</p>
                  <b className="text-2xl">
                    {(report.totals[k] || 0).toLocaleString("pt-BR")}
                  </b>
                </div>
              ))}
            </div>
            <h3 className="mt-6 mb-3 font-semibold">
              Usuários e acessos públicos
            </h3>
            <p className="text-sm mb-3">
              Até 100 atores com mais chamadas no mês. O UID identifica o
              usuário no Firebase Authentication. Acessos públicos são
              atribuídos à empresa, sem atribuir o visitante ao proprietário.
            </p>
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    {[
                      "Usuário / origem",
                      ...fields.map(([, label]) => label),
                      "Estimativa parcial",
                    ].map((label) => (
                      <th className="p-2 text-left" key={label}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.actors.map((a) => (
                    <tr key={a.id}>
                      <td className="p-2 break-all">
                        {a.uid || "Acessos públicos"}
                      </td>
                      {fields.map(([k]) => (
                        <td key={k} className="p-2">
                          {a[k] || 0}
                        </td>
                      ))}
                      <td className="p-2">
                        {partialCost(a, rates) === null
                          ? "—"
                          : money(partialCost(a, rates))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!report.actors.length && (
              <p className="mt-3">Nenhum consumo registrado neste mês.</p>
            )}
          </>
        )}
      </Card>
      <Card title="Estimativa parcial de custo">
        <p className="mb-4 text-sm">
          Informe suas tarifas convertidas para reais, conforme região e
          contrato. Não descontamos franquias nem créditos. Bytes de resposta
          são uma aproximação da transferência; duração é diagnóstico, não
          unidade de cobrança. Duas escritas de medição por chamada estão
          incluídas nos contadores. Consultas a este relatório e operações não
          instrumentadas também podem gerar cobrança.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            ["firestoreReads", "R$ por milhão de leituras"],
            ["firestoreWrites", "R$ por milhão de escritas"],
            ["functionCalls", "R$ por milhão de chamadas"],
            ["responseBytes", "R$ por GB de resposta"],
          ].map(([k, label]) => (
            <Field
              key={k}
              label={label}
              type="number"
              min="0"
              step="any"
              value={rates[k]}
              onChange={(e) => setRates((r) => ({ ...r, [k]: e.target.value }))}
            />
          ))}
        </div>
        <p className="mt-4 font-semibold">
          {estimate === null
            ? "Preencha as tarifas e consulte um mês para calcular."
            : `Estimativa parcial da empresa: ${money(estimate)}`}
        </p>
        <p className="mt-3 text-sm">
          Para conferir o gasto efetivo, use o faturamento do projeto no Google
          Cloud. Estes indicadores ajudam a distribuir consumo entre empresas e
          usuários, mas não substituem a conciliação com a fatura.
        </p>
      </Card>
    </div>
  );
}
