import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { httpsCallable } from "firebase/functions";
import { firebase, isFirebase } from "../infrastructure/firebase";

export function ReferralNotice({uid}) {
  const { t } = useTranslation();
  const code = new URLSearchParams(window.location.search).get("indicacao");
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!code || !isFirebase) return;
    let active = true;
    httpsCallable(firebase.functions, "referralPreview")({code}).then(({data}) => {
      if (active) setMessage([data.name ? t("referral.invitedBy", { name: data.name }) : t("referral.partnerUnknown"), data.phone, data.own && t("referral.ownAccount")].filter(Boolean).join(" · "));
    }).catch(() => {if (active) setMessage(t("referral.previewFailed"));});
    return () => { active = false; };
  }, [code, uid, t]);
  return code && message ? <p role="status" className="my-3 rounded-xl border p-3">{message}</p> : null;
}
