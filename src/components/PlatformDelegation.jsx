import { useCallback, useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { ShieldCheck, GitBranch, RefreshCw } from "lucide-react";
import { firebase } from "../infrastructure/firebase";
import { Button, Card } from "./ui";

const call = async (action, data = {}) => (await httpsCallable(firebase.functions, "platformDelegation")({ action, ...data })).data;
const statusLabels = { not_requested: "Não solicitado", pending: "Aguardando aprovação", approved: "Aprovado", rejected: "Recusado", revoked: "Revogado" };

export function PlatformDelegationAdmin() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const refresh = useCallback(async () => {
    setBusy(true); setError("");
    try { setRows((await call("list")).profiles || []); }
    catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { const timer = setTimeout(refresh, 0); return () => clearTimeout(timer); }, [refresh]);
  async function review(uid, decision) {
    setBusy(true); setError("");
    try { await call("review", { uid, decision }); await refresh(); }
    catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  }
  return <Card title="Administradores delegados · Estagiários">
    <p className="text-sm">Aprovação separada do perfil DEV. O administrador delegado utiliza a documentação e coordena colaboração na própria branch. Não recebe acesso global, dados de clientes, financeiro ou permissão para aprovar novos desenvolvedores.</p>
    <Button secondary className="my-3" onClick={refresh} disabled={busy}><RefreshCw size={16}/> Atualizar solicitações</Button>
    {error && <p role="alert" className="text-red-600">{error}</p>}
    {!rows.length && !busy && <p className="text-sm text-slate-500">Nenhuma solicitação.</p>}
    <div className="space-y-2">{rows.map(row => <article key={row.uid} className="rounded-xl border border-current/20 p-3">
      <b>{row.displayName || row.email}</b><p className="break-all text-sm">{row.email} · @{row.githubUsername}</p>
      <p className="break-all text-xs">{row.branchName} · {statusLabels[row.status] || row.status}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {row.status === "pending" && <><Button disabled={busy} onClick={() => review(row.uid,"approve")}>Aprovar delegação</Button><Button secondary disabled={busy} onClick={() => review(row.uid,"reject")}>Recusar</Button></>}
        {row.status === "approved" && <Button secondary disabled={busy} onClick={() => review(row.uid,"revoke")}>Revogar delegação</Button>}
      </div>
    </article>)}</div>
  </Card>;
}

export function PlatformDelegateWorkspace({ user, onLogout }) {
  const [record, setRecord] = useState(null);
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(true);
  const refresh = useCallback(async () => {
    setBusy(true); setError(""); setRecord(null); setRequests([]);
    try {
      const status = await call("status");
      const proposals = status.active ? await call("branchRequests") : { requests: [] };
      setRecord(status); setRequests(proposals.requests || []);
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { const timer = setTimeout(refresh, 0); return () => clearTimeout(timer); }, [refresh, user.uid]);
  // Recheck when returning from GitHub, so a revoked profile cannot be reused.
  useEffect(() => {
    const update = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, [refresh]);
  async function run(action, data = {}) {
    setBusy(true); setError(""); setNotice("");
    try { await call(action, data); setNotice("Solicitação registrada."); await refresh(); }
    catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-4xl space-y-5 p-4 sm:p-8">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0"><h1 className="flex items-center gap-2 text-2xl font-bold"><ShieldCheck/> Administração delegada</h1><p className="break-all text-sm">{user.email}</p></div>
      <div className="flex gap-2"><Button secondary onClick={refresh} disabled={busy}>Atualizar</Button><Button secondary onClick={onLogout}>Trocar conta</Button></div>
    </header>
    {error && <p role="alert" className="rounded-lg border border-red-500 p-3 text-red-600">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {!record && busy && <p role="status">Validando permissões…</p>}
    {record && <Card title="Seu perfil">
      <p className="text-sm">Situação: <b>{record.active ? "Aprovado" : record.profile.status === "approved" ? "Suspenso — confirme o acesso DEV" : statusLabels[record.profile.status] || record.profile.status}</b></p>
      <p className="mt-2 text-sm">O acesso depende da aprovação do administrador principal e de um perfil DEV com GitHub confirmado e limitado à branch pessoal.</p>
      <div className="mt-3 flex flex-wrap gap-3">
        <a className="rounded-xl border border-current/20 px-4 py-2 text-sm font-semibold" href="/#/desenvolvedores/portal">Abrir documentação e área DEV</a>
        {record.eligible && !["pending","approved"].includes(record.profile.status) && <Button disabled={busy} onClick={() => run("request")}>Solicitar acesso de administrador delegado</Button>}
      </div>
    </Card>}
    {record?.active && <Card title="Sua branch e colaborações">
      <p className="flex items-center gap-2 break-all font-semibold"><GitBranch size={19}/> {record.profile.branchName}</p>
      <p className="mt-2 text-sm">Compartilhe seu usuário GitHub (@{record.profile.githubUsername}) com desenvolvedores já aprovados para receber solicitações nesta branch. A aprovação não concede escrita direta ou acesso global: o trabalho é entregue via pull request.</p>
      <a className="my-3 inline-block text-brand underline" href={"https://github.com/lincomdistribuidora/comercio-cloud/tree/" + encodeURIComponent(record.profile.branchName)} target="_blank" rel="noreferrer">Abrir branch no GitHub</a>
      {!requests.length && <p className="text-sm text-slate-500">Nenhuma colaboração solicitada.</p>}
      {requests.map(row => <article className="my-2 rounded-xl border border-current/20 p-3" key={row.uid}>
        <b>@{row.githubUsername}</b><p className="break-all text-xs">{row.sourceBranch} → {record.profile.branchName} · {statusLabels[row.status]}</p>
        <div className="mt-2 flex flex-wrap gap-2">{row.status === "pending" && <><Button disabled={busy} onClick={() => run("reviewBranch",{uid:row.uid,decision:"approve"})}>Aceitar nesta branch</Button><Button secondary disabled={busy} onClick={() => run("reviewBranch",{uid:row.uid,decision:"reject"})}>Recusar</Button></>}
          {row.status === "approved" && <><a className="rounded-xl border px-4 py-2 text-sm" href={"https://github.com/lincomdistribuidora/comercio-cloud/compare/" + encodeURIComponent(record.profile.branchName) + "..." + encodeURIComponent(row.sourceBranch)} target="_blank" rel="noreferrer">Revisar alterações no GitHub</a><Button secondary disabled={busy} onClick={() => run("reviewBranch",{uid:row.uid,decision:"revoke"})}>Revogar</Button></>}
        </div>
      </article>)}
    </Card>}
    {record?.eligible && <Card title="Colaborar com outra branch">
      <form className="space-y-3" onSubmit={event => { event.preventDefault(); void run("requestBranch",{githubUsername:username}); }}>
        <label className="block text-sm">Usuário GitHub do administrador delegado<input required value={username} onChange={event => setUsername(event.target.value)} placeholder="usuario-github" className="mt-1 w-full"/></label>
        <Button disabled={busy}>Solicitar colaboração</Button>
      </form>
    </Card>}
    <a className="text-sm text-brand underline" href="/#/home">Voltar ao site</a>
  </main>;
}
