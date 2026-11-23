import { useMemo, useState } from "react";
import { allocatePartnerRevenue, distributeAnnualBonusPool } from "../domain/partnerLedger";
import { Button, Card, Field } from "../components/ui";

const money = cents => (cents / 100).toLocaleString("pt-BR", {style:"currency", currency:"BRL"});
export function PartnerLab() {
  const [partners, setPartners] = useState([]);
  const [payments, setPayments] = useState([]);
  const [message, setMessage] = useState("");
  const [annualReserve, setAnnualReserve] = useState("0");
  const ranking = useMemo(() => distributeAnnualBonusPool(
    partners.map(partner => ({id:partner.id, netRevenueCents:partner.netRevenueCents})),
    Math.max(0, Math.round((Number(annualReserve) || 0) * 100)),
  ), [partners, annualReserve]);

  function addPartner(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const id = String(data.get("partner") || "").trim();
    if (!id || partners.some(partner => partner.id === id)) {
      setMessage("Informe um identificador de parceiro inédito.");
      return;
    }
    setPartners(current => [...current, {id, netRevenueCents:0}]);
    setMessage("");
    form.reset();
  }
  function addPayment(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const partnerId = String(data.get("partner") || "");
    const reference = String(data.get("reference") || "").trim();
    const grossCents = Math.round(Number(data.get("gross")) * 100);
    const gatewayFeeCents = Math.round(Number(data.get("fee")) * 100);
    try {
      if (!partners.some(partner => partner.id === partnerId)) throw new Error("Selecione um parceiro cadastrado.");
      if (!reference || payments.some(payment => payment.reference === reference)) throw new Error("Informe uma referência única.");
      const allocation = allocatePartnerRevenue({grossCents, gatewayFeeCents});
      setPayments(current => [...current, {partnerId, reference, ...allocation}]);
      setPartners(current => current.map(partner => partner.id === partnerId
        ? {...partner, netRevenueCents:partner.netRevenueCents + allocation.netCents}
        : partner));
      setMessage("");
      form.reset();
    } catch (error) { setMessage(error.message); }
  }
  return <main className="mx-auto max-w-4xl space-y-5 p-6">
    <h1 className="text-3xl font-bold">Laboratório de divisão 50/20/30</h1>
    <p>Ambiente local de simulação. Os dados ficam somente nesta aba e não criam cobranças nem transferências reais.</p>
    <Card title="Cadastrar parceiro de teste"><form onSubmit={addPartner} className="space-y-3">
      <Field name="partner" label="Identificador do parceiro" required/>
      <Button>Cadastrar parceiro fictício</Button>
    </form></Card>
    <Card title="Simular pagamento recebido"><form onSubmit={addPayment} className="space-y-3">
      <label className="block">Parceiro<select className="mt-1 block w-full" name="partner" required>{partners.map(partner => <option key={partner.id} value={partner.id}>{partner.id}</option>)}</select></label>
      <Field label="Referência única" name="reference" required/>
      <div className="grid gap-3 sm:grid-cols-2"><Field label="Pagamento bruto (R$)" name="gross" type="number" min="0.01" step="0.01" required/><Field label="Tarifa do gateway (R$)" name="fee" type="number" min="0" step="0.01" required/></div>
      <Button disabled={!partners.length}>Calcular divisão</Button>
    </form></Card>
    {message && <p role="alert">{message}</p>}
    <Card title="Pagamentos simulados">{payments.length ? payments.map(payment => <div className="border-b py-3" key={payment.reference}>
      <p className="font-semibold">{payment.reference} · {payment.partnerId}</p>
      <p className="text-sm">Bruto {money(payment.grossCents)} · Tarifa {money(payment.gatewayFeeCents)} · Líquido {money(payment.netCents)}</p>
      <p className="text-sm">Parceiro 50%: {money(payment.partnerCents)} · Reserva 20%: {money(payment.bonusReserveCents)} · Operação 30%: {money(payment.operationCents)}</p>
    </div>) : <p>Nenhum pagamento simulado.</p>}</Card>
    <Card title="Ranking e distribuição ilustrativa da reserva anual">
      <Field label="Reserva anual a distribuir (R$)" name="reserve" type="number" min="0" step="0.01" value={annualReserve} onChange={event => setAnnualReserve(event.target.value)}/>
      <p className="mt-2 text-sm text-slate-500">A primeira metade do ranking por receita líquida recebe peso 2; a segunda metade, peso 1. Informe a reserva já apurada para simular sua distribuição.</p>
      {ranking.map(partner => <p className="border-b py-2" key={partner.id}>#{partner.rank} · {partner.id} · receita líquida {money(partner.netRevenueCents)} · peso {partner.weight} · bonificação {money(partner.bonusCents)}</p>)}
      {!ranking.length && <p className="mt-3">Cadastre parceiros para montar o ranking.</p>}
    </Card>
  </main>;
}
