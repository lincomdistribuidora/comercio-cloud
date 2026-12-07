const MAX_ERRORS = 10;
const listeners = new Set();
let captured = [];

function redact(value, max = 5000) {
  return String(value || "")
    .replace(/Bearer\s+[A-Za-z0-9._~+\/-]+=*/gi, "Bearer [redigido]")
    .replace(/github_pat_[A-Za-z0-9_]+/gi, "[token redigido]")
    .replace(/gh[pousr]_[A-Za-z0-9_]+/gi, "[token redigido]")
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[chave redigida]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[e-mail redigido]")
    .replace(/(password|senha|secret|token|authorization)\s*[:=]\s*[^\s,;]+/gi, "$1=[redigido]")
    .slice(0, max);
}
function publish() { listeners.forEach(listener => listener()); }
export function getCapturedClientErrors() { return captured; }
export function subscribeClientErrors(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function recordClientError(error, context = {}) {
  const entry = {
    id: (globalThis.crypto?.randomUUID?.() || String(Date.now()) + Math.random()),
    kind: redact(context.kind || "react", 40),
    page: redact(String(context.page || "desconhecida").replace(/^#\/?/, "").split(/[?#]/, 1)[0], 80),
    message: redact(error?.message || error || "Erro sem mensagem", 1000),
    stack: redact(error?.stack || "", 5000),
    componentStack: redact(context.componentStack || "", 3000),
    source: redact(context.source || "", 300),
    line: Number.isInteger(context.line) ? context.line : null,
    column: Number.isInteger(context.column) ? context.column : null,
    occurredAt: new Date().toISOString(),
  };
  const duplicate = captured.find(item =>
    item.page === entry.page && item.message === entry.message &&
    Date.now() - Date.parse(item.occurredAt) < 10000
  );
  if (duplicate) return duplicate;
  captured = [...captured, entry].slice(-MAX_ERRORS);
  publish();
  return entry;
}
export function clearCapturedClientErrors() {
  captured = [];
  publish();
}
export function installClientErrorCapture() {
  if (typeof window === "undefined" || window.__orbitaErrorCaptureInstalled) return;
  window.__orbitaErrorCaptureInstalled = true;
  window.addEventListener("error", event => {
    const target = event.target instanceof Element ? event.target : null;
    const resource = target && ["SCRIPT", "LINK"].includes(target.tagName);
    if (resource) {
      const rawUrl = target.getAttribute("src") || target.getAttribute("href") || "";
      let source = "";
      try { source = new URL(rawUrl, window.location.href).pathname; } catch { source = ""; }
      recordClientError("Falha ao carregar recurso do aplicativo", {
        kind: "resource",
        page: window.location.hash,
        source,
      });
      return;
    }
    recordClientError(event.error || event.message, {
      kind: "window",
      page: window.location.hash,
      source: event.filename ? String(event.filename).split(/[?#]/, 1)[0] : "",
      line: event.lineno,
      column: event.colno,
    });
  }, true);
  window.addEventListener("unhandledrejection", event => {
    recordClientError(event.reason, { kind: "unhandledrejection", page: window.location.hash });
  });
}
