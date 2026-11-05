import { useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { repository } from "../application/repository";
import Auth from "./Auth";
import { Button, Card } from "../components/ui";

export function PartnerPortal() {
  const [user, setUser] = useState(undefined);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => repository.observe(setUser), []);
  async function enroll() {
    setBusy(true);
    setError("");
    try {
      const response = await httpsCallable(firebase.functions, "partnerEnrollment")();
      setCode(response.data.code);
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
      </label> : <Button disabled={busy} onClick={enroll}>Obter meu link de indicação</Button>}
      {error && <p role="alert">{error}</p>}
    </Card>
    <a href="/">Abrir Órbita</a>
    <button className="ml-5" onClick={async () => {setCode("");setError("");await repository.logout();}}>Sair</button>
  </main>;
}
