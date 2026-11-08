import { useEffect, useRef, useState } from "react";
import { Card, Button } from "./ui";
import { repository } from "../application/repository";
import { sharedLocal } from "../infrastructure/localServerRepository";
import { isFirebase } from "../infrastructure/firebase";

export function InstagramConnection({ tenantId }) {
  const [status, setStatus] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const available = isFirebase || sharedLocal;
  const dirty = useRef(false);
  async function refresh() {
    if (available) setStatus(await repository.instagramStatus(tenantId));
  }
  useEffect(() => {
    let active = true;
    const load = () =>
      !dirty.current &&
      available &&
      repository
        .instagramStatus(tenantId)
        .then((s) => {
          if (active) setStatus(s);
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    load();
    window.addEventListener("focus", load);
    return () => {
      active = false;
      window.removeEventListener("focus", load);
    };
  }, [tenantId, available]);
  async function action(method, ...args) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await repository[method](tenantId, ...args);
      dirty.current = false;
      await refresh();
      setNotice(
        method === "instagramStatus"
          ? result.configured
            ? "Estado da conexão consultado."
            : "A configuração Meta ainda está pendente."
          : result?.cached
            ? "Conteúdo em cache. Novas consultas são liberadas após cinco minutos."
            : "Alteração concluída.",
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function connect() {
    // Abre a aba no clique para preservar o gesto exigido pelo navegador.
    const tab = window.open("about:blank", "_blank");
    if (!tab) {
      setError("Permita abrir uma nova aba para autorizar a conta na Meta.");
      return;
    }
    tab.opener = null;
    setBusy(true);
    setError("");
    try {
      const { url } = await repository.instagramStart(tenantId);
      tab.location.href = url;
      setNotice(
        "Conclua a autorização na Meta e volte aqui para escolher a conta.",
      );
    } catch (e) {
      tab.close();
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const change = (field, value) => {
    dirty.current = true;
    setNotice("Há alterações de exibição ainda não salvas.");
    setStatus((s) => ({ ...s, [field]: value }));
  };
  function toggle(field, id, enabled) {
    change(
      field,
      enabled
        ? [...(status[field] || []), id]
        : (status[field] || []).filter((v) => v !== id),
    );
  }
  return (
    <Card title="Conectar Instagram da loja">
      <p className="mb-4 text-sm">
        Autorize uma conta profissional do Instagram (Business ou Creator), vinculada a uma Página do Facebook, e escolha a conta desta loja. Contas pessoais não são compatíveis com esta integração. Cada loja tem sua própria conexão; sua senha é informada somente na Meta.
        {isFirebase
          ? " Selecione o portfólio empresarial que possui a conta."
          : " No modo local, selecione a Página vinculada."}
      </p>
      {!available ? (
        <p>
          Conexão disponível no servidor local compartilhado. O serviço de
          produção será conectado na etapa de integração.
        </p>
      ) : (
        <>
          {status && !status.configured && (
            <div className="mb-4 rounded-xl border p-4 text-sm space-y-2">
              <p className="font-semibold">
                A integração Meta ainda não foi configurada no servidor.
              </p>
              <p>
                O responsável pela plataforma precisa cadastrar o aplicativo
                Meta, configurar as credenciais e registrar a URL de retorno.
                Depois disso, cada cliente poderá autorizar a própria conta.
              </p>
              {status.redirectUri && (
                <p className="break-all">
                  Retorno configurado: {status.redirectUri}
                </p>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              onClick={connect}
              disabled={busy || !status?.configured}
            >
              {status?.connected
                ? "Reconectar Instagram"
                : "Conectar Instagram"}
            </Button>
            <Button
              type="button"
              secondary
              disabled={busy}
              onClick={() => action("instagramStatus")}
            >
              Verificar conexão
            </Button>
          </div>
          {status?.notice && <p className="mt-3 text-sm">{status.notice}</p>}
          {!!status?.candidates?.length && (
            <div className="mt-4 space-y-3 rounded-xl border p-4">
              <p className="font-semibold">
                Qual conta deve ser usada nesta loja?
              </p>
              <p className="text-sm">
                Até 100 contas autorizadas são consultadas. Se faltar uma,
                confira os acessos concedidos na Meta.
              </p>
              {status.candidates.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-t pt-3"
                >
                  <span>
                    {p.name}
                    {p.username ? " · @" + p.username : ""}
                  </span>
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() => action("instagramSelect", p.id)}
                  >
                    Usar esta conta
                  </Button>
                </div>
              ))}
            </div>
          )}
          {status?.connected && (
            <div className="mt-5 space-y-4">
              <p className="font-semibold">
                {status.needsReconnect
                  ? "Conexão precisa ser renovada: "
                  : "Conta conectada: "}
                {status.username ? "@" + status.username : status.pageName}
              </p>
              <p className="text-sm">
                {status.pageName ? "Página: " + status.pageName + ". " : ""}
                {status.syncedAt
                  ? "Última consulta: " +
                    new Date(status.syncedAt).toLocaleString("pt-BR")
                  : ""}
              </p>
              {status.error && <p role="alert">{status.error}</p>}
              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  secondary
                  disabled={busy || !status.configured}
                  onClick={() => action("instagramSync")}
                >
                  {busy ? "Aguarde…" : "Atualizar publicações e Stories"}
                </Button>
                <Button
                  type="button"
                  secondary
                  disabled={busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Desconectar o Instagram desta loja e retirar seu conteúdo do website?",
                      )
                    )
                      action("instagramDisconnect");
                  }}
                >
                  Desconectar desta loja
                </Button>
              </div>
              <p className="text-sm">
                São consultados até 25 posts e 25 Stories recentes, conforme a
                Meta disponibilizar. No site aparecem até 20 publicações e 12 stories. Stories
                saem quando expiram. As mídias são carregadas do Instagram.
              </p>
              {["posts", "stories"].map((edge) => {
                const posts = edge === "posts",
                  label = posts ? "Publicações" : "Stories",
                  publish = posts ? "publishPosts" : "publishStories",
                  auto = posts ? "autoPosts" : "autoStories",
                  selected = posts ? "selectedPosts" : "selectedStories";
                return (
                  <details key={edge} className="rounded-xl border p-4" open>
                    <summary className="cursor-pointer font-semibold">
                      {label} disponíveis ({status[edge]?.length || 0})
                    </summary>
                    <label className="mt-3 flex gap-2">
                      <input
                        type="checkbox"
                        className="w-auto"
                        checked={!!status[publish]}
                        onChange={(e) => change(publish, e.target.checked)}
                      />
                      Exibir {label.toLowerCase()} no website
                    </label>
                    <label className="mt-3 flex gap-2">
                      <input
                        type="checkbox"
                        className="w-auto"
                        checked={!!status[auto]}
                        onChange={(e) => change(auto, e.target.checked)}
                      />
                      Incluir os mais recentes automaticamente
                    </label>
                    <p className="my-3 text-sm">
                      Sem inclusão automática, marque os conteúdos que deseja
                      exibir. A publicação geral do site também precisa estar
                      habilitada.
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                      {status[edge]?.map((item) => (
                        <article
                          key={item.id}
                          className="min-w-0 rounded-xl border p-3"
                        >
                          {item.image && (
                            <img
                              src={item.image}
                              alt=""
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="h-36 w-full rounded-lg object-contain"
                            />
                          )}
                          <label className="mt-2 flex gap-2">
                            <input
                              type="checkbox"
                              className="w-auto"
                              disabled={status[auto]}
                              checked={
                                status[selected]?.includes(item.id) || false
                              }
                              onChange={(e) =>
                                toggle(selected, item.id, e.target.checked)
                              }
                            />
                            <span className="break-words">{item.title}</span>
                          </label>
                          <p className="mt-2 text-sm whitespace-pre-wrap line-clamp-3">
                            {item.description}
                          </p>
                          <p className="mt-2 text-sm">
                            {new Date(item.timestamp).toLocaleString("pt-BR")}
                          </p>
                          {item.url && (
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm underline"
                            >
                              Conferir no Instagram ↗
                            </a>
                          )}
                        </article>
                      ))}
                    </div>
                  </details>
                );
              })}
              <Button
                type="button"
                disabled={busy}
                onClick={() =>
                  action("instagramPreferences", {
                    publishPosts: status.publishPosts,
                    publishStories: status.publishStories,
                    autoPosts: status.autoPosts,
                    autoStories: status.autoStories,
                    selectedPosts: status.selectedPosts,
                    selectedStories: status.selectedStories,
                  })
                }
              >
                Salvar exibição do Instagram
              </Button>
              <p className="text-sm">
                Estas preferências são salvas separadamente do formulário do
                site. Com exibição habilitada, a consulta é renovada ao acessar
                o site, com cache de cinco minutos. Autorizações revogadas
                precisam de nova conexão.
              </p>
            </div>
          )}
        </>
      )}
      {error && (
        <p className="mt-4" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-4" role="status">
          {notice}
        </p>
      )}
    </Card>
  );
}
