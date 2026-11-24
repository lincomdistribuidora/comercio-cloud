import { useState } from "react";
import { createBillingPayment, applyBillingEvent, nextMonthlyPeriod } from "../domain/paymentLifecycle";
import { Button, Card, Field } from "../components/ui";

const money = cents => (cents / 100).toLocaleString("pt-BR", {style:"currency",currency:"BRL"});
const labels = {pending:"Pendente",authorized:"Autorizado",paid:"Pago",failed:"Falhou",canceled:"Cancelado",partially_refunded:"Estorno parcial",refunded:"Estornado"};
export function BillingLab() {
  const [payments,setPayments] = useState([]);
  const [message,setMessage] = useState("");
  function create(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const recurrence = data.get("recurrence");
      const payment = createBillingPayment({
        id:crypto.randomUUID(),
        payerType:data.get("payerType"),
        payerId:String(data.get("payerId")).trim(),
        tenantId:data.get("payerType")==="tenant" ? String(data.get("payerId")).trim() : null,
        planId:data.get("payerType")==="tenant" ? String(data.get("planId")) : null,
        amountCents:Math.round(Number(data.get("amount"))*100),
        gatewayFeeCents:Math.round(Number(data.get("fee"))*100),
        method:data.get("method"),
        recurrence,
        period:recurrence==="monthly" ? nextMonthlyPeriod(new Date()) : null,
      });
      setPayments(current=>[payment,...current]);
      setMessage("");
      form.reset();
    } catch(error) { setMessage(error.message); }
  }
  function dispatch(paymentId,type,refundGrossCents) {
    setPayments(current=>current.map(payment=>{
      if(payment.id!==paymentId) return payment;
      try {
        const result=applyBillingEvent(payment,{id:crypto.randomUUID(),type,refundGrossCents});
        setMessage(result.replayed ? "Evento repetido ignorado por idempotência." : "Evento simulado aplicado.");
        return result.payment;
      } catch(error) { setMessage(error.message); return payment; }
    }));
  }
  return <main className="mx-auto max-w-5xl space-y-5 p-6">
    <h1 className="text-3xl font-bold">Laboratório local de cobranças</h1>
    <p>Simulador isolado para validar cartão, Pix, boleto, recorrência, webhooks, falhas, estornos e divisão financeira. Não chama o Mercado Pago, não cria cobranças e não movimenta dinheiro real.</p>
    <Card title="Criar cobrança fictícia">
      <form onSubmit={create} className="grid gap-4 sm:grid-cols-2">
        <label>Quem paga<select name="payerType" className="block w-full rounded border p-2"><option value="tenant">Cliente Órbita</option><option value="partner">Parceiro</option><option value="sponsor">Patrocinador</option></select></label>
        <Field label="ID do pagador / estabelecimento" name="payerId" required/>
        <Field label="Plano / referência" name="planId" defaultValue="pro"/>
        <Field label="Valor bruto (R$)" name="amount" type="number" min="0.01" step="0.01" defaultValue="100" required/>
        <Field label="Tarifa simulada (R$)" name="fee" type="number" min="0" step="0.01" defaultValue="4" required/>
        <label>Meio de pagamento<select name="method" className="block w-full rounded border p-2"><option value="card">Cartão</option><option value="pix">Pix</option><option value="boleto">Boleto</option></select></label>
        <label>Recorrência<select name="recurrence" className="block w-full rounded border p-2"><option value="one-time">Pagamento único / cobrança do ciclo</option><option value="monthly">Mensal automática (cartão)</option></select></label>
        <div className="sm:col-span-2"><Button>Criar cobrança de teste</Button></div>
      </form>
    </Card>
    {message && <p role="status" className="rounded-xl border p-3 text-sm">{message}</p>}
    <div className="space-y-4">
      {payments.map(payment=><Card key={payment.id} title={`${payment.payerType} · ${payment.payerId} · ${labels[payment.status]}`}>
        <p className="text-sm">ID {payment.id} · {payment.method.toUpperCase()} · {payment.recurrence==="monthly" ? "Recorrente mensal" : "Pagamento único"}</p>
        {payment.period && <p className="text-sm">Ciclo: {payment.period.start} até {payment.period.end}</p>}
        <p className="mt-2">Bruto {money(payment.grossCents)} · Tarifa {money(payment.gatewayFeeCents)}</p>
        {payment.status==="pending" && <div className="mt-4 flex flex-wrap gap-2"><Button onClick={()=>dispatch(payment.id,"payment.approved")}>Simular aprovação / webhook</Button><Button secondary onClick={()=>dispatch(payment.id,"payment.rejected")}>Simular recusa</Button><Button secondary onClick={()=>dispatch(payment.id,"payment.cancelled")}>Cancelar</Button></div>}
        {payment.status==="paid" && <div className="mt-4 space-y-2">
          <p className="font-semibold">Divisão líquida</p>
          <p>Parceiro 50%: {money(payment.allocation.partnerCents)} · Reserva 20%: {money(payment.allocation.bonusReserveCents)} · Operação 30%: {money(payment.allocation.operationCents)}</p>
          <div className="flex flex-wrap gap-2"><Button secondary onClick={()=>dispatch(payment.id,"payment.partially_refunded",Math.round(payment.grossCents/2))}>Simular estorno de 50%</Button><Button secondary onClick={()=>dispatch(payment.id,"payment.refunded",payment.grossCents)}>Simular estorno total</Button></div>
        </div>}
        {payment.status==="partially_refunded" && <div className="mt-3"><p>Reversão aguardando confirmação do provedor: {money(payment.refund.refundGrossCents)} bruto · {money(payment.refund.refundNetCents)} líquido.</p><Button secondary onClick={()=>dispatch(payment.id,"payment.refunded",payment.grossCents)}>Simular estorno total restante</Button></div>}
        {payment.status==="refunded" && <p className="mt-3">Estorno total simulado. A reversão continua marcada como pendente de confirmação do provedor no ledger.</p>}
        {payment.processedEventIds.length>0 && <p className="mt-3 text-xs text-slate-500">Eventos processados: {payment.processedEventIds.length}</p>}
      </Card>)}
      {!payments.length && <Card><p>Nenhuma cobrança de teste criada.</p></Card>}
    </div>
  </main>;
}
