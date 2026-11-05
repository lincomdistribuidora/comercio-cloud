import { useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { firebase, isFirebase } from "../infrastructure/firebase";

export function ReferralNotice({uid}) {
  const code = new URLSearchParams(window.location.search).get("indicacao");
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!code || !isFirebase) return;
    let active = true;
    httpsCallable(firebase.functions, "referralPreview")({code}).then(({data}) => {
      if (active) setMessage([data.name ? "Indicação de " + data.name : "Convite do parceiro (nome ainda não informado)", data.phone, data.own && "Você está usando sua própria conta. Saia e entre com a conta da loja indicada."].filter(Boolean).join(" · "));
    }).catch(error => {if (active) setMessage(error.message);});
    return () => { active = false; };
  }, [code, uid]);
  return code && message ? <p role="status" className="my-3 rounded-xl border p-3">{message}</p> : null;
}
