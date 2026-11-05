import { useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { repository } from "../application/repository";
import Auth from "./Auth";
import { Button, Card } from "../components/ui";

export function PartnerPortal() {
  const [user, setUser] = useState(undefined);
  const [code, setCode] = useState("");
  const [notice,setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => repository.observe(setUser), []);
  const [contact, setContact] = useState({name:"", phone:""});
  useEffect(() => {
    setCode("");
    setContact({name:"", phone:""});
    setNotice("");
    setError("");
    if (!user) return;
    let active = true;
    setBusy(true);
    httpsCallable(firebase.functions, "partnerEnrollment")({action:"lookup"})
      .then(({data}) => {
        if (!active) return;
        if (data.enrolled) {
          setCode(data.code);
          setContact(data.contact);
        }
      })
      .catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [user?.uid]);
  async function enroll(update = false) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await httpsCallable(firebase.functions, "partnerEnrollment")(update ? {contact} : {});
      setContact(response.data.contact || {name:"",phone:""});
      setCode(response.data.code);
      if (update) setNotice("Contato público salvo. Seu link já apresenta essas informações.");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  if (user === undefined) return <p>Carregando…</p>;
  if (!user) return <Auth partner initialRegister />;
  const link = new URL("/", window.location.origin);
  link.searchParams.set("indicacao", code);
  link.hash = "/register";
  return <main className="mx-auto max-w-xl space-y-5 p-8">
    <h1 className="text-3xl font-semibold">Área do parceiro</h1>
    <Card title={user.email}>
      {code ? <label className="block">Seu link de indicação
        <input className="mt-2 w-full rounded border p-2" readOnly value={link.href} onFocus={e => e.target.select()}/>
      </label> : <Button disabled={busy} onClick={() => enroll()}>Obter meu link de indicação</Button>}
      {code && <form className="mt-5 grid gap-3" onSubmit={e => {e.preventDefault(); enroll(true);}}>
        <label>Nome público do parceiro<input className="block w-full" required maxLength={80} value={contact.name} onChange={e => setContact({...contact,name:e.target.value})}/></label>
        <label>Telefone público com DDD (opcional)<input className="block w-full" type="tel" placeholder="27999999999" value={contact.phone} onChange={e => setContact({...contact,phone:e.target.value.replace(/[^0-9+]/g,"")})}/></label>
        <p>Quem abrir seu link verá esses dados.</p>
        <Button disabled={busy}>Salvar contato público</Button>
      </form>}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </Card>
    <p>Você pode indicar a Órbita sem ter uma loja.</p>
    <details><summary>Também sou lojista ou funcionário</summary>
      <a href="/?area=loja#/app">Acessar ou cadastrar minha loja</a>
    </details>
    <a className="block" href="/planos">Consultar planos</a>
    <button className="ml-5" onClick={async () => {setCode("");setError("");await repository.logout();}}>Sair</button>
  </main>;
}
