import { useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { firebase, isFirebase } from "../infrastructure/firebase";

export function useFinancialReport(tenantId, month, expensePage = null, revision = 0) {
  const key = [tenantId, month, expensePage, revision].join(":");
  const [state, setState] = useState({ key:"", data:null, error:"" });
  useEffect(() => {
    let active = true;
    if (!isFirebase || !tenantId || !/^\d{4}(?:-\d{2})?$/.test(month)) return undefined;
    const payload = { tenantId, financialPeriod:month,
      ...(expensePage !== null ? { expensesOnly:true, expensePage } : {}) };
    httpsCallable(firebase.functions, "workspace", { timeout:120000 })(payload)
      .then(result => { if (active) setState({ key, data:result.data, error:"" }); })
      .catch(error => { if (active) setState({ key, data:null, error:error.message }); });
    return () => { active = false; };
  }, [tenantId, month, expensePage, revision, key]);
  return { data:state.key === key ? state.data : null, error:state.key === key ? state.error : "",
    loading:isFirebase && state.key !== key };
}
