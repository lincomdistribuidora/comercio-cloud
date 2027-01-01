import { useEffect, useRef, useState } from "react";
import { repository } from "../application/repository";
import { employeeLoginPath } from "../domain/employeeAccess.js";
import { isSellerAppPath } from "../domain/sellerApp.js";
import { workspaceAppRequest } from "../domain/workspaceApp.js";
import Auth from "../pages/Auth";
import EmployeeLogin from "../pages/EmployeeLogin";
import { PlatformDelegateWorkspace } from "./PlatformDelegation";

/** Explicit login links must never silently reuse an unrelated existing account. */
export function WorkspaceEntry({ route, children }) {
  const previousUser = useRef(undefined);
  const [user, setUser] = useState(undefined);
  const [accepted, setAccepted] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const admin = route.startsWith("administracao/");
  const store = employeeLoginPath(route) || (workspaceAppRequest(window.location)?.role === "seller" ? workspaceAppRequest(window.location)?.store : "");
  useEffect(() => repository.observe(next => {
    if (previousUser.current === null && next) setAccepted(next.uid);
    if (previousUser.current && !next) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search + "#/" + route);
      setAccepted("");
    }
    previousUser.current = next?.uid || null;
    setUser(next);
  }), [route]);
  async function switchAccount() {
    setBusy(true); setError("");
    try {
      // Preserve the explicit store login when the workspace has replaced the hash.
      window.history.replaceState(null, "", window.location.pathname + window.location.search + "#/" + route);
      await repository.logout(); setAccepted("");
    }
    catch (cause) { setError(cause.message || "Não foi possível sair da conta."); }
    finally { setBusy(false); }
  }
  if (user === undefined) return <main role="status" className="grid min-h-screen place-items-center">Verificando sua sessão…</main>;
  if (user && accepted !== user.uid) return <main className="mx-auto grid min-h-screen max-w-lg content-center gap-4 p-6">
    <h1 className="text-2xl font-bold">Escolha a conta para entrar</h1>
    <p>Já existe uma sessão neste navegador. Você pode continuar com ela ou entrar com outra conta sem usar a janela anônima.</p>
    <div className="min-w-0 rounded-xl border border-current/20 p-4"><b className="break-words">{user.name || user.email}</b><p className="break-all text-sm">{user.email}</p></div>
    <button className="rounded-xl bg-brand p-3 font-semibold text-white" onClick={() => setAccepted(user.uid)}>Continuar com esta conta</button>
    <button className="rounded-xl border border-current/30 p-3" disabled={busy} onClick={switchAccount}>Entrar com outra conta</button>
    {store && !isSellerAppPath(window.location.pathname) && <a className="rounded-xl border border-current/30 p-3 text-center" href={"/vendedor/#" + store} target="_blank" rel="noopener noreferrer">Abrir acesso de vendas em outra janela</a>}
    {error && <p role="alert">{error}</p>}
  </main>;
  if (user) return admin && !user.platformAdmin ? <PlatformDelegateWorkspace user={user} onLogout={switchAccount}/> : children;
  return store ? <EmployeeLogin storePath={store}/> : <Auth area={admin ? "admin" : "client"}/>;
}
