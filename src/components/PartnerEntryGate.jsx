import { useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { firebase, isFirebase } from "../infrastructure/firebase";
import { repository } from "../application/repository";
import { LoadingSplash } from "./LoadingSplash";

/** Resolve o destino antes de montar o painel e seu cadastro de loja. */
export function PartnerEntryGate({ children }) {
  const enabled = isFirebase && window.location.pathname === "/" &&
    new URLSearchParams(window.location.search).get("area") !== "loja";
  const [status, setStatus] = useState(enabled ? "loading" : "ready");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let generation = 0;
    const unsubscribe = repository.observe(async user => {
      const current = ++generation;
      setError("");
      if (!user || user.platformAdmin || user.orbitaEmployee) {
        setStatus("ready");
        return;
      }
      setStatus("loading");
      try {
        const { data } = await httpsCallable(firebase.functions, "partnerEnrollment")({ action: "lookup" });
        if (current !== generation) return;
        if (typeof data.enrolled !== "boolean") throw new Error("Atualize a função partnerEnrollment para continuar.");
        const route = window.location.hash.replace(/^#\/?/, "").split("?")[0];
        const enteredThroughHome = !route || route === "home";
        if (data.enrolled && enteredThroughHome) window.location.replace(data.profiles?.commercial === false && data.profiles?.developer === true ? "/#/desenvolvedores/portal" : "/#/parceiros/portal");
        else setStatus("ready");
      } catch (e) {
        if (current !== generation) return;
        setError(e.message);
        setStatus("error");
      }
    });
    return () => { generation++; unsubscribe(); };
  }, [enabled, attempt]);
  if (status === "ready") return children;
  if (status === "loading") return <LoadingSplash message="Verificando sua área de acesso…" />;
  return <main className="mx-auto max-w-xl space-y-4 p-10">
    <p role="alert">Não foi possível verificar sua área de acesso. {error}</p>
    <button onClick={() => setAttempt(value => value + 1)}>Tentar novamente</button>
    <button className="ml-5" onClick={() => repository.logout()}>Sair</button>
  </main>;
}
