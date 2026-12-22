import { Banknote, Smartphone, CreditCard, Wallet } from "lucide-react";
import { money } from "../pages/shared";
import { paymentChoices } from "../../functions/src/domain/paymentPrices.js";

const known = { cash:["Dinheiro", Banknote], pix:["Pix", Smartphone], debit_card:["Cartão de débito", CreditCard],
  credit_card:["Cartão de crédito", CreditCard], card:["Cartão", CreditCard], unknown:["Sem forma informada", Wallet] };

export function PaymentBreakdown({ methods = {}, paidMethods = {}, costMethods = {}, unpaid = 0, settings }) {
  const labels = Object.fromEntries(paymentChoices([], settings).map(row => [row.id, row.label]));
  const format = n => money(n || 0, settings.currency);
  const ids = [...new Set(["cash", "pix", "debit_card", "credit_card", ...Object.keys(methods), ...Object.keys(paidMethods)])];
  const title = id => known[id]?.[0] || labels[id] || id;
  return <div className="space-y-5">
    <section>
      <h3 className="mb-3 font-semibold">Vendas por forma de pagamento</h3>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{ids.filter(id => known[id] || Object.hasOwn(methods,id)).map(id => {
        const Icon = known[id]?.[1] || Wallet;
        return <div key={id} className="rounded-xl border border-current/15 p-3">
          <p className="flex items-center gap-2 text-sm font-semibold"><Icon size={18}/>{title(id)}</p>
          <p className="mt-1 text-xl font-bold">{format(methods[id])}</p>
        </div>;
      })}</div>
      <p className="mt-2 text-sm">Saldo a prazo no momento da venda · <b>{format(unpaid)}</b></p>
    </section>
    <section>
      <h3 className="mb-2 font-semibold">Custos pagos por forma</h3>
      {Object.entries(costMethods).map(([id, row]) => <div key={id}
        className="flex flex-wrap justify-between gap-2 border-b border-current/15 py-2 text-sm">
        <b>{title(id)}</b><span>Fixos {format(row.fixed)} · Variáveis {format(row.variable)}</span>
      </div>)}
      {!Object.keys(costMethods).length && <p className="text-sm">Nenhum custo fixo ou variável pago no período.</p>}
    </section>
    <section>
      <h3 className="mb-2 font-semibold">Lançamentos pagos por forma</h3>
      <p className="mb-2 text-xs opacity-75">Entradas e saídas pelo vencimento do mês. Lançamentos sem forma informada aparecem separadamente.</p>
      <div className="space-y-2">{Object.entries(paidMethods).map(([id, row]) =>
        <div key={id} className="flex flex-wrap justify-between gap-2 rounded-lg border border-current/15 p-3 text-sm">
          <b>{title(id)}</b><span>Entradas {format(row.income)} · Saídas {format(row.expense)}</span>
        </div>)}</div>
      {!Object.keys(paidMethods).length && <p className="text-sm">Nenhum lançamento pago no período.</p>}
    </section>
  </div>;
}
