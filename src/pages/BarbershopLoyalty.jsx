import { useEffect, useState } from "react";
import { Button, Card } from "../components/ui";

const inputClass = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white";
const newRequestId = () => globalThis.crypto?.randomUUID?.() || "loyalty-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
function formatDate(value) {
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("pt-BR");
}

/** Fidelidade eletrônica: regras, registros de visitas e resgates sem depender de Serviços. */
export function BarbershopLoyalty({ data, member, run, busy, tenantId }) {
  const barber = data?.settings?.barbershop || {};
  const customers = Array.isArray(data?.customers) ? data.customers.filter((customer) => !customer.archived) : [];
  const [visitsGoal, setVisitsGoal] = useState(Number(barber.loyaltyVisitsGoal) || 10);
  const [reward, setReward] = useState(barber.loyaltyReward || "Recompensa definida pela barbearia");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const canManage = member?.role === "owner";
  const canRegister = canManage || member?.permissions?.includes("customers.manage");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setVisitsGoal(Number(barber.loyaltyVisitsGoal) || 10);
      setReward(barber.loyaltyReward || "Recompensa definida pela barbearia");
    }, 0);
    return () => window.clearTimeout(timer);
  }, [tenantId, barber.loyaltyVisitsGoal, barber.loyaltyReward]);

  async function saveSettings(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    const result = await run("barbershopSettings", {
      loyaltyVisitsGoal: Number(visitsGoal),
      loyaltyReward: reward,
    });
    if (result !== false) setNotice("Configurações do cartão salvas.");
  }

  async function registerVisit(customer) {
    setError("");
    setNotice("");
    const result = await run("loyaltyVisit", {
      requestId: newRequestId(),
      customerId: customer.id,
    });
    if (result !== false) setNotice("Visita registrada no cartão de " + customer.name + ".");
  }

  async function redeem(customer) {
    setError("");
    setNotice("");
    const result = await run("loyaltyRedeem", { customerId: customer.id });
    if (result !== false) setNotice("Recompensa marcada como resgatada para " + customer.name + ".");
  }

  return (
    <div className="space-y-5">
      <Card>
        <p className="text-sm text-emerald-700 dark:text-emerald-300">Fidelidade da barbearia</p>
        <h2 className="mt-1 text-2xl font-semibold">Cartão de fidelidade</h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-300">Esta área administra somente as regras do cartão, as visitas e os resgates. Registre a visita aqui depois de atender o cliente.</p>
      </Card>

      {error && <Card><p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p></Card>}
      {notice && <Card><p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{notice}</p></Card>}

      {canManage && <Card title="Regras do cartão">
        <form onSubmit={saveSettings} className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">Visitas para liberar recompensa
            <input className={inputClass} type="number" min="2" max="50" step="1" value={visitsGoal} onChange={(event) => setVisitsGoal(event.target.value)} required />
          </label>
          <label className="block text-sm">Recompensa
            <input className={inputClass} maxLength={120} value={reward} onChange={(event) => setReward(event.target.value)} required />
          </label>
          <div className="sm:col-span-2"><Button disabled={busy}>Salvar regras do cartão</Button></div>
        </form>
      </Card>}

      <Card title="Cartões dos clientes">
        {!customers.length ? <p className="text-sm text-slate-500 dark:text-slate-300">Cadastre clientes para iniciar os cartões de fidelidade.</p> : (
          <div className="space-y-3">
            {customers.map((customer) => {
              const stamps = Number(customer.loyaltyStamps) || 0;
              const rewards = Number(customer.loyaltyRewards) || 0;
              const lastVisit = customer.lastLoyaltyVisitAt;
              return <article key={customer.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{customer.name}</p>
                    <p className="text-sm text-slate-500 dark:text-slate-300">{stamps} de {visitsGoal} visitas · {rewards} recompensa(s) disponível(is)</p>
                    {lastVisit && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Última visita registrada: {formatDate(lastVisit)}</p>}
                  </div>
                  {canRegister && <div className="flex flex-wrap gap-2">
                    <Button secondary disabled={busy} onClick={() => registerVisit(customer)}>Registrar visita</Button>
                    {rewards > 0 && <Button secondary disabled={busy} onClick={() => redeem(customer)}>Registrar resgate</Button>}
                  </div>}
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: Math.min(100, stamps / Math.max(1, Number(visitsGoal)) * 100) + "%" }} />
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Próxima recompensa: {reward}</p>
              </article>;
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
