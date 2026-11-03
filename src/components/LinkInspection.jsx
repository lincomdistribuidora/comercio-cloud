import { useState } from "react";
import { Button } from "./ui";
import { isFirebase } from "../infrastructure/firebase";
import { sharedLocal } from "../infrastructure/localServerRepository";
import { repository } from "../application/repository";
import { publicUrl } from "../domain/storefront.js";

/** Consulta sob demanda; nunca publica ou altera o carrossel automaticamente. */
export function LinkInspection({ url, tenantId }) {
  const [busy, setBusy] = useState(false),
    [result, setResult] = useState(null),
    [error, setError] = useState("");
  async function test() {
    setError("");
    setResult(null);
    setBusy(true);
    try {
      publicUrl(url);
      setResult(await repository.inspectLink(tenantId, url));
    } catch (e) {
      setError(e.message || "Não foi possível consultar o link.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="min-w-0 space-y-3 sm:col-span-2">
      <Button
        type="button"
        secondary
        disabled={busy || !url || !sharedLocal || isFirebase}
        onClick={test}
      >
        {busy ? "Consultando…" : "Testar link e feed"}
      </Button>
      {(!sharedLocal || isFirebase) && (
        <p className="text-sm">
          Consulta disponível no servidor de testes local. Em produção, será
          necessário conectar o serviço de consulta.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm">
          Consulta inconclusiva: {error} Verifique o link ou tente novamente.
        </p>
      )}
      {result && (
        <section
          role="status"
          className="space-y-3 rounded-xl border p-4 text-sm break-words"
        >
          <p className="font-semibold">
            {result.state === "reachable"
              ? "Servidor respondeu"
              : result.state === "missing"
                ? "Página não encontrada"
                : "Consulta limitada"}{" "}
            · HTTP {result.status}
          </p>
          <p>{result.message}</p>
          {result.title && (
            <p>
              <strong>Título da página:</strong> {result.title}
            </p>
          )}
          {result.description && (
            <p>
              <strong>Descrição:</strong> {result.description}
            </p>
          )}
          <p>
            Consultado em {new Date(result.checkedAt).toLocaleString("pt-BR")}.
          </p>
          {result.feeds.map((feed, i) => (
            <details key={feed.url + i} className="rounded-lg border p-3" open>
              <summary className="cursor-pointer font-semibold">
                {feed.title || "Feed público"} — {feed.count} item(ns)
                retornado(s)
              </summary>
              <p className="mt-2">
                Exibindo até 20 prévias. O feed pode disponibilizar somente as
                publicações mais recentes.
              </p>
              <ol className="mt-3 space-y-3">
                {feed.items.map((item, n) => (
                  <li key={n} className="border-t pt-3">
                    <p className="font-semibold">
                      {item.title || "Sem título"}
                    </p>
                    <p>{item.description || "Sem descrição disponível."}</p>
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline"
                      >
                        Abrir publicação ↗
                      </a>
                    )}
                  </li>
                ))}
              </ol>
            </details>
          ))}
          {result.warnings?.map((w, i) => (
            <p key={i}>{w}</p>
          ))}
          <p>
            A consulta não verifica a titularidade e não adiciona publicações ao
            site. Revise o conteúdo antes de cadastrá-lo no carrossel.
          </p>
        </section>
      )}
    </div>
  );
}
