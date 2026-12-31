import { useEffect, useMemo, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { BellRing, RefreshCw, Send } from "lucide-react";

const roleLabels = { admin: "Administração", socio: "Sócio", desenvolvedor: "Desenvolvedor", cliente: "Cliente" };


export function NotificationAdministration() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [audienceFilter, setAudienceFilter] = useState("all");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const { data } = await httpsCallable(firebase.functions, "notificationCenter")({ action: "admin-list" });
      setUsers(Array.isArray(data.users) ? data.users : []);
    } catch (e) { setError(e.message || "Não foi possível carregar as permissões."); }
    finally { setLoading(false); }
  }

  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const visibleUsers = useMemo(() => users.filter((user) =>
    audienceFilter === "all" || user.roles?.includes(audienceFilter),
  ), [users, audienceFilter]);

  async function send(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true); setError(""); setNotice("");
    try {
      const { data } = await httpsCallable(firebase.functions, "notificationCenter")({
        action: "admin-send",
        title: form.get("title"),
        body: form.get("body"),
        audience: form.get("audience"),
        category: form.get("category"),
        link: form.get("link") || "/#/home",
      });
      setNotice("Envio concluído: " + data.sent + " dispositivo(s) receberam o alerta; " +
        data.failed + " falharam. Público elegível: " + data.users + " usuário(s).");
      formElement.reset();
      await load();
    } catch (e) { setError(e.message || "Não foi possível enviar o alerta."); }
    finally { setBusy(false); }
  }

  return <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-start gap-3"><BellRing className="mt-1 text-cyan-600 dark:text-cyan-300"/><div><h2 className="text-xl font-semibold">Alertas para usuários inscritos</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">O envio alcança somente dispositivos com permissão concedida e categoria habilitada.</p></div></div>
      <button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50 dark:border-slate-700"><RefreshCw size={15}/>{loading ? "Atualizando…" : "Atualizar inscritos"}</button>
    </div>
    <form onSubmit={send} className="grid gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800 sm:grid-cols-2">
      <label className="text-sm font-medium">Enviar para
        <select name="audience" className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
          <option value="all">Todos os perfis inscritos</option><option value="cliente">Clientes</option><option value="socio">Sócios</option><option value="desenvolvedor">Desenvolvedores</option>
        </select>
      </label>
      <label className="text-sm font-medium">Categoria
        <select name="category" required className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
          <option value="platform">Avisos da plataforma</option><option value="products">Novidades e módulos</option><option value="support">Atualizações de chamados</option><option value="billing">Planos e pagamentos</option>
        </select>
      </label>
      <label className="text-sm font-medium sm:col-span-2">Título<input name="title" required maxLength={80} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900"/></label>
      <label className="text-sm font-medium sm:col-span-2">Mensagem<textarea name="body" required maxLength={240} rows={3} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900"/></label>
      <label className="text-sm font-medium sm:col-span-2">Destino dentro do Órbita<input name="link" defaultValue="/#/home" placeholder="/#/home" className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900"/><span className="mt-1 block text-xs font-normal text-slate-500">Use uma rota interna começando com /, por exemplo /#/suporte.</span></label>
      <div className="sm:col-span-2"><button disabled={busy || !users.length} className="inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-4 py-2.5 font-bold text-slate-950 disabled:opacity-50"><Send size={16}/>{busy ? "Enviando…" : "Enviar alerta"}</button></div>
    </form>
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{notice}</p>}
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h3 className="font-semibold">Quem permitiu notificações</h3><p className="text-xs text-slate-500">{users.length} usuário(s) · {users.reduce((sum, user) => sum + user.devices, 0)} dispositivo(s) ativo(s)</p></div>
      <select aria-label="Filtrar inscritos por perfil" value={audienceFilter} onChange={(e) => setAudienceFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900">
        <option value="all">Todos os perfis</option><option value="cliente">Clientes</option><option value="socio">Sócios</option><option value="desenvolvedor">Desenvolvedores</option><option value="admin">Administração</option>
      </select>
    </div>
    {loading && <p role="status" className="text-sm text-slate-500">Carregando usuários inscritos…</p>}
    {!loading && !visibleUsers.length && <p className="rounded-xl border border-dashed border-slate-300 p-5 text-sm text-slate-500 dark:border-slate-700">Nenhum usuário inscrito neste perfil. A lista aparece depois que a pessoa permite notificações em um dispositivo.</p>}
    {!!visibleUsers.length && <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-700"><tr><th className="px-3 py-2">Usuário</th><th className="px-3 py-2">Perfil</th><th className="px-3 py-2">Dispositivos</th><th className="px-3 py-2">Última atualização</th></tr></thead><tbody className="divide-y divide-slate-100 dark:divide-slate-800">
      {visibleUsers.map((user) => <tr key={user.uid}><td className="px-3 py-3"><div className="font-medium">{user.displayName || "Sem nome"}</div><div className="text-xs text-slate-500">{user.email || user.uid}</div></td><td className="px-3 py-3"><div className="flex flex-wrap gap-1">{(user.roles || []).map((role) => <span key={role} className="rounded-full bg-slate-100 px-2 py-1 text-xs dark:bg-slate-800">{roleLabels[role] || role}</span>)}</div></td><td className="px-3 py-3">{user.devices}</td><td className="px-3 py-3">{user.lastSeen ? new Date(user.lastSeen).toLocaleString("pt-BR") : "—"}</td></tr>)}
    </tbody></table></div>}
    <div className="rounded-lg bg-cyan-50 p-3 text-xs leading-5 text-cyan-950 dark:bg-cyan-950 dark:text-cyan-100">Categoria e permissão do navegador são verificadas antes de cada envio. Os tokens dos dispositivos não são exibidos nesta tela.</div>
  </section>;
}
