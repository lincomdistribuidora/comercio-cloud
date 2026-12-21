import { useCallback, useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { Activity, AlertTriangle, CheckCircle2, Clock3, ExternalLink, RefreshCw, ShieldCheck } from "lucide-react";
import { firebase } from "../infrastructure/firebase";

const statusLabel = status => ({
  success: "Concluído",
  passed: "Sem apontamentos",
  failure: "Falhou",
  findings: "Com vulnerabilidades",
  skipped: "Não executado",
  not_configured: "Ainda não configurado",
  unknown: "Sem resultado",
  coverage_not_returned: "Cobertura ainda não informada",
}[status] || status || "Sem resultado");
const statusTone = status => ["success", "passed"].includes(status)
  ? "text-emerald-700 dark:text-emerald-300"
  : ["failure", "findings"].includes(status)
    ? "text-rose-700 dark:text-rose-300"
    : "text-amber-700 dark:text-amber-300";
const formatDate = value => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Data indisponível" : date.toLocaleString("pt-BR", { dateStyle: "medium", timeStyle: "short" });
};
const numberOrDash = value => Number.isSafeInteger(value) ? value : "—";
const formatBytes = value => {
  if (!Number.isSafeInteger(value) || value < 0) return "—";
  if (value < 1024) return value + " B";
  const units = ["KB", "MB", "GB"];
  let size = value / 1024;
  let unit = units[0];
  for (let index = 1; size >= 1024 && index < units.length; index += 1) {
    size /= 1024;
    unit = units[index];
  }
  return size.toFixed(1) + " " + unit;
};

export function DeveloperQualityTimeline() {
  const [reports, setReports] = useState([]);
  const [configured, setConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");

  const refresh = useCallback(async () => {
    try {
      const { data } = await httpsCallable(firebase.functions, "developerContributions")({ action: "qualityHistory" });
      setReports(Array.isArray(data?.reports) ? data.reports : []);
      setConfigured(data?.configured === true);
      setWarning(data?.warning || "");
    } catch (cause) {
      setError(cause?.message || "Não foi possível carregar o histórico de desenvolvimento.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    httpsCallable(firebase.functions, "developerContributions")({ action: "qualityHistory" })
      .then(({ data }) => {
        if (!active) return;
        setReports(Array.isArray(data?.reports) ? data.reports : []);
        setConfigured(data?.configured === true);
      setWarning(data?.warning || "");
      })
      .catch(cause => {
        if (active) setError(cause?.message || "Não foi possível carregar o histórico de desenvolvimento.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <Activity className="mt-1 text-cyan-600" size={20}/>
        <div>
          <h3 className="text-lg font-semibold">Qualidade e segurança do Órbita</h3>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500 dark:text-slate-400">Histórico por atualização integrada na branch dev. A execução automática acompanha ESLint, testes, build e vulnerabilidades; cada registro mantém o link do workflow no GitHub.</p>
        </div>
      </div>
      <button type="button" onClick={() => { setLoading(true); setError(""); void refresh(); }} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50 dark:border-slate-600">
        <RefreshCw size={15} className={loading ? "animate-spin" : ""}/>{loading ? "Atualizando…" : "Atualizar histórico"}
      </button>
    </div>

    <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><p className="text-xs font-semibold text-slate-500">ESLint</p><p className="mt-1 text-sm">Erros e avisos registrados em cada execução.</p></div>
      <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><p className="text-xs font-semibold text-slate-500">Sonar</p><p className="mt-1 text-sm">Cobertura e Quality Gate aparecerão quando o Sonar for configurado.</p></div>
      <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><p className="text-xs font-semibold text-slate-500">Vulnerabilidades</p><p className="mt-1 text-sm">Contagem por severidade do npm audit, frontend e Functions.</p></div>
      <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-3 dark:border-cyan-900 dark:bg-cyan-950/30"><p className="text-xs font-semibold text-cyan-800 dark:text-cyan-200">Último build · v{reports[0]?.version || "—"}</p><p className="mt-1 text-lg font-bold">{formatBytes(reports[0]?.buildMetrics?.totalBytes)}</p><p className="text-xs text-slate-600 dark:text-slate-300">gzip {formatBytes(reports[0]?.buildMetrics?.totalGzipBytes)} · {numberOrDash(reports[0]?.buildMetrics?.assetCount)} arquivos</p>{reports[1]?.buildMetrics?.totalBytes && reports[0]?.buildMetrics?.totalBytes ? <p className="mt-1 text-xs">Variação: {reports[0].buildMetrics.totalBytes >= reports[1].buildMetrics.totalBytes ? "+" : "−"}{formatBytes(Math.abs(reports[0].buildMetrics.totalBytes - reports[1].buildMetrics.totalBytes))} em relação à versão anterior</p> : <p className="mt-1 text-xs text-slate-500">A comparação aparece após a próxima execução.</p>}</div>
    </div>

    {warning && <p role="status" className="mt-4 text-sm text-amber-700 dark:text-amber-300">{warning}</p>}
    {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
    {loading && <p role="status" className="mt-4 text-sm text-slate-500">Carregando execuções recentes…</p>}
    {!loading && !error && reports.length === 0 && <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
      <p className="font-semibold">{configured ? "Ainda não há execuções registradas." : "O histórico será criado pela primeira execução automática."}</p>
      <p className="mt-1">Quando uma atualização chegar à branch dev, o GitHub Actions executará as verificações e iniciará a linha do tempo.</p>
      <a className="mt-2 inline-flex items-center gap-1 font-semibold text-cyan-700 underline dark:text-cyan-300" href="https://github.com/lincomdistribuidora/comercio-cloud/actions" target="_blank" rel="noreferrer">Ver Actions no GitHub <ExternalLink size={13}/></a>
    </div>}

    {!loading && reports.length > 0 && <ol className="mt-5 space-y-4">
      {reports.map(report => <li key={report.id} className="relative rounded-xl border border-slate-200 p-4 dark:border-slate-700">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="flex items-center gap-2 font-semibold"><Clock3 size={15}/>{formatDate(report.createdAt)}</p><p className="mt-1 text-xs text-slate-500">v{report.version || "—"} · branch <code>{report.branch || "dev"}</code> · commit <code>{String(report.commit || "").slice(0, 8) || "—"}</code></p></div>
          {report.runUrl && <a className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 underline dark:text-cyan-300" href={report.runUrl} target="_blank" rel="noreferrer">Abrir logs da execução <ExternalLink size={13}/></a>}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><p className="text-xs font-semibold">ESLint</p><p className="mt-1 text-sm"><span className="font-bold">{numberOrDash(report.lint?.errors)}</span> erros · <span className="font-bold">{numberOrDash(report.lint?.warnings)}</span> avisos</p><p className={"mt-1 text-xs " + statusTone(report.lint?.status)}>{statusLabel(report.lint?.status)}</p></div>
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><p className="text-xs font-semibold">Testes e build</p><p className={"mt-1 text-xs " + statusTone(report.checks?.tests)}><CheckCircle2 className="mr-1 inline" size={13}/>Testes: {statusLabel(report.checks?.tests)}</p><p className={"mt-1 text-xs " + statusTone(report.checks?.functionsTests)}>Teste Functions: {statusLabel(report.checks?.functionsTests)}</p><p className={"mt-1 text-xs " + statusTone(report.checks?.functionsCheck)}>Verificação Functions: {statusLabel(report.checks?.functionsCheck)}</p><p className={"mt-1 text-xs " + statusTone(report.checks?.build)}>Build: {statusLabel(report.checks?.build)}</p><p className="mt-1 text-xs">Saída: {formatBytes(report.buildMetrics?.totalBytes)} · gzip {formatBytes(report.buildMetrics?.totalGzipBytes)}</p><p className="text-xs text-slate-500">{numberOrDash(report.buildMetrics?.assetCount)} arquivos de build</p></div>
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><p className="text-xs font-semibold">npm audit · vulnerabilidades</p><p className="mt-1 text-xs">Críticas {numberOrDash(report.vulnerabilities?.critical)} · altas {numberOrDash(report.vulnerabilities?.high)}</p><p className="mt-1 text-xs">Moderadas {numberOrDash(report.vulnerabilities?.moderate)} · baixas {numberOrDash(report.vulnerabilities?.low)}</p><p className={"mt-1 text-xs " + statusTone(report.checks?.securityAudit)}>{statusLabel(report.checks?.securityAudit)}</p></div>
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><p className="text-xs font-semibold"><ShieldCheck className="mr-1 inline" size={14}/>Sonar</p><p className="mt-1 text-sm">{Number.isFinite(report.sonar?.coverage) ? report.sonar.coverage.toFixed(1) + "% de cobertura" : "Cobertura —"}</p><p className={"mt-1 text-xs " + statusTone(report.sonar?.status)}>{statusLabel(report.sonar?.status)}</p></div>
        </div>
        {report.lint?.findings?.length > 0 && <details className="mt-3 rounded-lg border border-amber-200 p-3 dark:border-amber-900"><summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold"><AlertTriangle size={15}/>Ver apontamentos ESLint ({report.lint.findings.length} exibidos)</summary><ul className="mt-3 space-y-2">{report.lint.findings.map((finding,index)=><li key={report.id + "-" + index} className="border-t border-slate-200 pt-2 text-xs dark:border-slate-700"><p className="font-semibold">{finding.severity === 2 ? "Erro" : "Aviso"} · {finding.rule} · {finding.file}{finding.line ? ":" + finding.line : ""}</p><p className="mt-1 text-slate-600 dark:text-slate-300">{finding.message}</p></li>)}</ul></details>}
      </li>)}
    </ol>}
  </section>;
}
