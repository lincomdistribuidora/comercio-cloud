import { useState } from "react";
import { rateFor, recordPayment } from "../domain/partnerLedger";
import { Button, Card, Field } from "../components/ui";

const money = cents => (cents / 100).toLocaleString("pt-BR", {style:"currency", currency:"BRL"});
export function PartnerLab() {
  const [stores, setStores] = useState([]);
  const [payments, setPayments] = useState([]);
  const [message, setMessage] = useState("");
  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      if (form.name === "store") {
        const id = data.get("store").trim().toLowerCase();
        const partner = data.get("partner").trim().toLowerCase();
        if (!id || !partner || stores.some(item => item.id === id)) throw Error("Informe um parceiro e uma loja inédita.");
        setStores([...stores, {id, partner, active:true}]);
      } else {
        const payment = recordPayment(stores, payments, data.get("store"), Math.round(Number(data.get("amount")) * 100), data.get("ref"));
        setPayments([...payments, payment]);
      }
      setMessage(""); form.reset();
    } catch (error) { setMessage(error.message); }
  }
  return <main className="mx-auto max-w-3xl space-y-5 p-6">
    <h1 className="text-3xl font-bold">Teste de comissões por indicação</h1>
    <p>Use dados fictícios. Os lançamentos ficam nesta aba até recarregar a página.</p>
    <Card title="Loja indicada"><form name="store" onSubmit={submit} className="space-y-3">
      <Field name="partner" label="Identificador do contribuinte" required/>
      <Field name="store" label="Identificador da loja" required/>
      <Button>Adicionar loja ativa</Button></form>
      {stores.map(s => <label className="block" key={s.id}><input type="checkbox" checked={s.active}
        onChange={() => setStores(stores.map(x => x.id === s.id ? {...x,active:!x.active} : x))}/> {s.id} · {s.partner}</label>)}
    </Card>
    <Card title="Simular mensalidade recebida"><form onSubmit={submit} className="space-y-3">
      <label>Loja <select name="store" required>{stores.filter(s => s.active).map(s => <option key={s.id}>{s.id}</option>)}</select></label>
      <Field label="Referência do pagamento" name="ref" required/><Field label="Valor recebido (R$)" name="amount" type="number" min="0.01" step="0.01" required/>
      <Button disabled={!stores.some(s => s.active)}>Registrar recebimento de teste</Button></form></Card>
    {message && <p role="alert">{message}</p>}
    <Card title="Extrato simulado">{payments.map(p => <p key={p.reference}>{p.reference} · {p.storeId} · {money(p.cents)} recebido · {p.rate}% para {p.partner} · comissão {money(p.commission)}</p>)}</Card>
    <Card title="Contribuintes">{[...new Set(stores.map(s => s.partner))].map(partner => {
      const active = stores.filter(s => s.partner === partner && s.active).length;
      const earned = payments.filter(p => p.partner === partner).reduce((sum,p) => sum+p.commission,0);
      return <p key={partner}>{partner} · {active} lojas ativas · faixa atual {rateFor(active)}% · acumulado {money(earned)}</p>;
    })}</Card>
  </main>;
}
