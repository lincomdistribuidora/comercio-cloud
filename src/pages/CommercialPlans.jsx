import { useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { repository } from "../application/repository";
import { Button, Card, Field } from "../components/ui";
import { QuoteSimulator } from "../components/QuoteSimulator";
import { createQuoteSelection } from "../domain/quoteCatalog";

export function CommercialPlans() {
  const [user,setUser] = useState(null);
  const [plans,setPlans] = useState([]);
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  const [selectedIndustry,setSelectedIndustry] = useState("distributor");
  const [selection,setSelection] = useState(() => createQuoteSelection("distributor"));
  useEffect(() => repository.observe(setUser), []);
  useEffect(() => {
    let alive = true;
    httpsCallable(firebase.functions,"commercialPlans")({}).then(r => {if(alive) setPlans(r.data);}).catch(e => {if(alive) setMessage(e.message);});
    return () => {alive = false;};
  },[user?.uid]);
  async function save(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const plan = {id:data.get("id"), name:data.get("name"), monthlyCents:Math.round(Number(data.get("price"))*100),
        features:data.get("features"), terms:data.get("terms"), active:data.get("active")==="on"};
      const result = await httpsCallable(firebase.functions,"commercialPlans")({action:"save",plan});
      setPlans(result.data); setMessage("Plano salvo.");
    } catch(error) {setMessage(error.message);}
    finally {setBusy(false);}
  }
  return <main className="mx-auto max-w-3xl space-y-5 p-8">
    <h1 className="text-3xl font-semibold">Planos do Órbita</h1>
    <p role="status">{message}</p>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6"><QuoteSimulator selectedIndustry={selectedIndustry} setSelectedIndustry={setSelectedIndustry} selection={selection} setSelection={setSelection} onCopied={()=>setMessage("Orçamento copiado para a área de transferência.")}/></section>
    {user?.platformAdmin && <Card title="Criar ou atualizar plano"><form onSubmit={save} className="grid gap-3">
      <Field label="Código do plano (reutilize para atualizar)" name="id" required pattern="[a-z0-9-]{1,40}"/>
      <Field label="Nome" name="name" required maxLength={80}/>
      <Field label="Mensalidade em reais" name="price" type="number" min="0" step="0.01" required/>
      <label>Funcionalidades descritas<textarea name="features" className="block w-full" maxLength={4000}/></label>
      <label>Texto dos termos<textarea name="terms" className="block w-full" maxLength={20000}/></label>
      <label><input name="active" type="checkbox"/> Publicar no catálogo</label>
      <Button disabled={busy}>Salvar plano</Button>
    </form></Card>}
    {!plans.length && <p>Os planos serão exibidos após a publicação pela administração.</p>}
    {plans.map(plan => <Card key={plan.id} title={plan.name}>
      <p>{(plan.monthlyCents/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})} / mês</p>
      <p className="whitespace-pre-wrap">{plan.features}</p>
      <details><summary>Termos</summary><p className="whitespace-pre-wrap">{plan.terms}</p></details>
      {user?.platformAdmin && <p>Código {plan.id} · {plan.active ? "Publicado" : "Rascunho"}</p>}
    </Card>)}
    <a href="/#/app">Continuar para minha loja</a>
  </main>;
}
