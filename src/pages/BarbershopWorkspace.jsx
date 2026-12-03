import { useEffect, useMemo, useState } from "react";
import { Card, Button } from "../components/ui";

const DEFAULT_SERVICES = [
  { id: "barber-haircut", name: "Corte de cabelo", category: "Cabelo", priceCents: 0, active: true },
  { id: "barber-beard", name: "Barba", category: "Barba", priceCents: 0, active: true },
  { id: "barber-haircut-beard", name: "Corte + barba", category: "Combos", priceCents: 0, active: true },
];
const DAY_OPTIONS = [14, 21, 30, 45, 60, 90];
const money = (cents) => (Math.max(0, Number(cents) || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const formatPriceInput = (cents) => (Math.max(0, Number(cents) || 0) / 100).toFixed(2).replace(".", ",");
function parsePriceCents(value) {
  let raw = String(value ?? "").trim().replace(/\s/g, "");
  if (raw.includes(",")) raw = raw.replace(/\./g, "").replace(",", ".");
  const amount = Number(raw);
  return Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) : 0;
}
const id = () => globalThis.crypto?.randomUUID?.() || "service-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const dateLabel = (value) => {
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
};
const digits = (value) => String(value || "").replace(/\\D/g, "");
function whatsappUrl(phone, name) {
  const number = digits(phone);
  if (number.length < 10) return "";
  const message = `Oi ${name || "tudo bem"}! Já faz um tempinho desde seu último atendimento na barbearia. Quer combinar seu próximo corte? Se preferir, responda por aqui.`;
  return "https://wa.me/" + number + "?text=" + encodeURIComponent(message);
}
const inputClass = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white";

export function BarbershopWorkspace({ data, member, run, busy, tenantId, section = "services" }) {
  const barber = data?.settings?.barbershop || {};
  const modules = new Set(data?.settings?.enabledModules || []);
  const customers = Array.isArray(data?.customers) ? data.customers.filter((item) => !item.archived) : [];
  const visits = Array.isArray(data?.serviceVisits) ? data.serviceVisits : [];
  const appointments = Array.isArray(data?.appointments) ? data.appointments : [];
  const [services, setServices] = useState(Array.isArray(barber.services) ? barber.services : DEFAULT_SERVICES);
  const [reminderAfterDays, setReminderAfterDays] = useState(barber.reminderAfterDays || 30);
  const [loyaltyVisitsGoal, setLoyaltyVisitsGoal] = useState(barber.loyaltyVisitsGoal || 10);
  const [loyaltyReward, setLoyaltyReward] = useState(barber.loyaltyReward || "Recompensa definida pela barbearia");
  const [serviceName, setServiceName] = useState("");
  const [serviceCategory, setServiceCategory] = useState("Cabelo");
  const [servicePrice, setServicePrice] = useState("");
  const [priceDrafts, setPriceDrafts] = useState({});
  const [customerId, setCustomerId] = useState("");
  const [selectedServices, setSelectedServices] = useState([]);
  const [appointmentCustomerId, setAppointmentCustomerId] = useState("");
  const [appointmentServices, setAppointmentServices] = useState([]);
  const [appointmentDate, setAppointmentDate] = useState("");
  const [appointmentNotes, setAppointmentNotes] = useState("");
  const [catalogDirty, setCatalogDirty] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const activeServices = services.filter((item) => item.active !== false);
  const serviceTotal = useMemo(() => activeServices.filter((item) => selectedServices.includes(item.id)).reduce((sum, item) => sum + (Number(item.priceCents) || 0), 0), [activeServices, selectedServices]);
  const appointmentTotal = useMemo(() => activeServices.filter((item) => appointmentServices.includes(item.id)).reduce((sum, item) => sum + (Number(item.priceCents) || 0), 0), [activeServices, appointmentServices]);
  const loyaltyEnabled = modules.has("loyalty");
  const appointmentsEnabled = modules.has("appointments");
  const canManage = member?.role === "owner";
  const catalogSaved = Array.isArray(barber.services) && barber.services.length > 0 && !catalogDirty;

  useEffect(() => {
    setServices(Array.isArray(barber.services) ? barber.services : DEFAULT_SERVICES);
    setCatalogDirty(false);
    setReminderAfterDays(barber.reminderAfterDays || 30);
    setLoyaltyVisitsGoal(barber.loyaltyVisitsGoal || 10);
    setLoyaltyReward(barber.loyaltyReward || "Recompensa definida pela barbearia");
  }, [tenantId, barber.services, barber.reminderAfterDays, barber.loyaltyVisitsGoal, barber.loyaltyReward]);

  const dueCustomers = customers.filter((customer) => {
    const due = customer.nextReminderAt?.toDate ? customer.nextReminderAt.toDate().getTime() : Date.parse(customer.nextReminderAt || "");
    return Number.isFinite(due) && due <= Date.now();
  }).sort((a, b) => (Date.parse(a.nextReminderAt || "") || 0) - (Date.parse(b.nextReminderAt || "") || 0));
  const today = new Date().toLocaleDateString("pt-BR");
  const visitsToday = visits.filter((visit) => new Date(visit.date || visit.createdAt).toLocaleDateString("pt-BR") === today).length;
  const scheduledAppointments = appointments.filter((item) => item.status === "scheduled").sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt));

  function toggleSelection(current, setCurrent, serviceId) {
    setCurrent((previous) => previous.includes(serviceId) ? previous.filter((item) => item !== serviceId) : [...previous, serviceId]);
  }
  function updateService(serviceId, field, value) {
    setCatalogDirty(true);
    setServices((current) => current.map((service) => service.id === serviceId ? { ...service, [field]: value } : service));
  }
  async function saveSettings(event) {
    event.preventDefault();
    setError(""); setNotice("");
    const savedServices = services.map((service) => ({
      ...service,
      priceCents: priceDrafts[service.id] === undefined ? Number(service.priceCents) || 0 : parsePriceCents(priceDrafts[service.id]),
    }));
    const result = await run("barbershopSettings", { services: savedServices, reminderAfterDays: Number(reminderAfterDays) });
    if (result !== false) {
      setServices(savedServices);
      setPriceDrafts({});
      setCatalogDirty(false);
      setNotice("Menu de serviços salvo.");
    }
  }
  async function saveLoyaltySettings(event) {
    event.preventDefault();
    setError(""); setNotice("");
    const result = await run("barbershopSettings", { loyaltyVisitsGoal: Number(loyaltyVisitsGoal), loyaltyReward });
    if (result !== false) setNotice("Regras de fidelidade salvas.");
  }
  function removeService(serviceId) {
    setServices((current) => current.filter((service) => service.id !== serviceId));
    setSelectedServices((current) => current.filter((item) => item !== serviceId));
    setAppointmentServices((current) => current.filter((item) => item !== serviceId));
    setPriceDrafts((current) => { const next = { ...current }; delete next[serviceId]; return next; });
    setCatalogDirty(true);
  }
  async function recordVisit(event) {
    event.preventDefault();
    setError(""); setNotice("");
    if (!customerId || !selectedServices.length) { setError("Selecione o cliente e ao menos um serviço."); return; }
    if (serviceTotal <= 0) { setError("Configure um preço maior que zero para os serviços selecionados."); return; }
    const result = await run("serviceVisit", { requestId: id(), customerId, serviceIds: selectedServices });
    if (result !== false) {
      setNotice(loyaltyEnabled ? "Atendimento registrado. A data do próximo lembrete e a fidelidade do cliente foram atualizadas." : "Atendimento registrado. A data do próximo lembrete foi atualizada.");
      setSelectedServices([]);
    }
  }
  async function createAppointment(event) {
    event.preventDefault();
    setError(""); setNotice("");
    if (!appointmentCustomerId || !appointmentServices.length || !appointmentDate) { setError("Informe cliente, serviço e data/horário."); return; }
    const result = await run("appointmentCreate", {
      requestId: id(), customerId: appointmentCustomerId, serviceIds: appointmentServices,
      scheduledAt: new Date(appointmentDate).toISOString(), notes: appointmentNotes,
    });
    if (result !== false) {
      setNotice("Agendamento salvo.");
      setAppointmentServices([]); setAppointmentDate(""); setAppointmentNotes("");
    }
  }
  async function redeem(customer) {
    setError(""); setNotice("");
    const result = await run("loyaltyRedeem", { customerId: customer.id });
    if (result !== false) setNotice("Recompensa marcada como resgatada para " + customer.name + ".");
  }
  async function registerLoyaltyVisit(customer) {
    setError(""); setNotice("");
    const result = await run("loyaltyVisit", { requestId: id(), customerId: customer.id });
    if (result !== false) setNotice("Visita registrada no cartão de " + customer.name + ".");
  }

  const loyaltyPanel = (
    <Card title="Cartão de fidelidade eletrônico">
        <p className="mb-4 text-sm text-slate-500 dark:text-slate-300">Cada atendimento registrado conta uma visita. Ao completar {loyaltyVisitsGoal}, o cartão libera uma recompensa. O barbeiro controla a entrega e o resgate.</p>
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">Visitas para recompensa<input className={inputClass} type="number" min="2" max="50" value={loyaltyVisitsGoal} onChange={(event) => setLoyaltyVisitsGoal(event.target.value)} /></label>
          <label className="block text-sm">Recompensa<input className={inputClass} maxLength={120} value={loyaltyReward} onChange={(event) => setLoyaltyReward(event.target.value)} /></label>
        </div>
        <div className="space-y-3">
          {customers.map((customer) => {
            const stamps = Number(customer.loyaltyStamps) || 0;
            const rewards = Number(customer.loyaltyRewards) || 0;
            return <article key={customer.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-semibold">{customer.name}</p><p className="text-sm text-slate-500">{stamps} de {loyaltyVisitsGoal} visitas · {rewards} recompensa(s) disponível(is)</p></div>
                <div className="flex flex-wrap gap-2">
                  {!modules.has("services") && canManage && <Button secondary disabled={busy} onClick={() => registerLoyaltyVisit(customer)}>Registrar visita</Button>}
                  {rewards > 0 && <Button secondary disabled={busy} onClick={() => redeem(customer)}>Registrar resgate</Button>}
                </div>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-emerald-500" style={{ width: Math.min(100, stamps / Math.max(1, Number(loyaltyVisitsGoal)) * 100) + "%" }} /></div>
              <p className="mt-2 text-xs text-slate-500">{loyaltyReward}</p>
            </article>;
          })}
          {!customers.length && <p className="text-sm text-slate-500">Clientes e cartões aparecerão aqui após o cadastro.</p>}
        </div>
      </Card>
  );
  if (section === "loyalty") {
    return (
      <div className="space-y-5">
        <Card>
          <p className="text-sm text-emerald-700 dark:text-emerald-300">Fidelidade da barbearia</p>
          <h2 className="mt-1 text-2xl font-semibold">Cartão de fidelidade</h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-300">Configure a recompensa e registre visitas. Serviços e Fidelidade podem ser habilitados separadamente em Configurações.</p>
        </Card>
        {error && <Card><p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p></Card>}
        {notice && <Card><p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{notice}</p></Card>}
        {loyaltyPanel}
        {canManage && <Button disabled={busy} onClick={saveLoyaltySettings}>Salvar regras de fidelidade</Button>}
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-sm text-slate-500 dark:text-slate-300">Operação da barbearia</p><h2 className="mt-1 text-2xl font-semibold">Atendimentos simples, direto pelo celular</h2></div>
          <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{visitsToday} atendimento(s) hoje</div>
        </div>
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-300">Cadastre os serviços e os clientes. Agendamento, equipe, produtos e fornecedores podem ser ligados ou desligados em Configurações.</p>
      </Card>

      {error && <Card><p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p></Card>}
      {notice && <Card><p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{notice}</p></Card>}

      <Card title="Registrar atendimento">
        {!customers.length ? <p className="text-sm text-slate-500">Cadastre o cliente primeiro em Clientes e contatos.</p> : (
          <form onSubmit={recordVisit} className="space-y-4">
            <label className="block text-sm font-medium">Cliente
              <select className={inputClass} value={customerId} onChange={(event) => setCustomerId(event.target.value)} required>
                <option value="">Selecione um cliente</option>
                {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}{customer.phone ? " · " + customer.phone : ""}</option>)}
              </select>
            </label>
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">Serviços deste atendimento</legend>
              {!activeServices.length && <p className="text-sm text-slate-500">Cadastre e ative serviços abaixo.</p>}
              {activeServices.map((service) => <label key={service.id} className="flex min-h-12 items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700">
                <input className="h-5 w-5" type="checkbox" checked={selectedServices.includes(service.id)} onChange={() => toggleSelection(selectedServices, setSelectedServices, service.id)} />
                <span className="min-w-0 flex-1"><span className="block font-medium">{service.name}</span><span className="text-xs text-slate-500">{service.category}</span></span>
                <span className="font-semibold">{money(service.priceCents)}</span>
              </label>)}
            </fieldset>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-900"><span className="text-sm">Total calculado pela soma dos serviços selecionados</span><strong className="text-xl">{money(serviceTotal)}</strong></div>
            {!catalogSaved && <p className="text-sm text-amber-700 dark:text-amber-300">Salve o catálogo de serviços antes de registrar atendimentos.</p>}
            <Button disabled={busy || !catalogSaved || !customers.length || !selectedServices.length || serviceTotal <= 0}>Salvar atendimento</Button>
          </form>
        )}
      </Card>

      {appointmentsEnabled && <Card title="Agendamentos">
        <form onSubmit={createAppointment} className="space-y-4">
          <label className="block text-sm font-medium">Cliente
            <select className={inputClass} value={appointmentCustomerId} onChange={(event) => setAppointmentCustomerId(event.target.value)} required>
              <option value="">Selecione um cliente</option>
              {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">Data e horário
            <input className={inputClass} type="datetime-local" value={appointmentDate} onChange={(event) => setAppointmentDate(event.target.value)} required />
          </label>
          <label className="block text-sm font-medium">Observação opcional
            <input className={inputClass} value={appointmentNotes} maxLength={500} onChange={(event) => setAppointmentNotes(event.target.value)} placeholder="Ex.: preferência do cliente" />
          </label>
          <fieldset className="space-y-2"><legend className="mb-2 text-sm font-medium">Serviço(s)</legend>
            {activeServices.map((service) => <label key={service.id} className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700"><input className="h-5 w-5" type="checkbox" checked={appointmentServices.includes(service.id)} onChange={() => toggleSelection(appointmentServices, setAppointmentServices, service.id)} /><span className="flex-1">{service.name}</span><span>{money(service.priceCents)}</span></label>)}
          </fieldset>
          <p className="text-sm">Estimativa: <strong>{money(appointmentTotal)}</strong></p>
          <Button disabled={busy || !customers.length || !appointmentServices.length}>Criar agendamento</Button>
        </form>
        <div className="mt-5 space-y-3">
          <h3 className="font-semibold">Próximos agendamentos</h3>
          {!scheduledAppointments.length && <p className="text-sm text-slate-500">Nenhum agendamento pendente.</p>}
          {scheduledAppointments.slice(0, 30).map((appointment) => <article key={appointment.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <div className="min-w-0 flex-1"><p className="font-medium">{appointment.customerName}</p><p className="text-sm text-slate-500">{dateLabel(appointment.scheduledAt)} · {(appointment.services || []).map((service) => service.name).join(", ")}</p></div>
            <Button secondary disabled={busy} onClick={() => run("appointmentCancel", { id: appointment.id })}>Cancelar</Button>
          </article>)}
        </div>
      </Card>}

      

      <Card title="Lembretes de retorno">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-500 dark:text-slate-300">O sistema destaca quem já atingiu a estimativa de retorno. O contato é iniciado pelo barbeiro no WhatsApp.</p>
          {canManage && <label className="text-sm">Lembrar após <select className="ml-2 rounded-xl border border-slate-300 bg-white p-2 dark:border-slate-700 dark:bg-slate-900" value={reminderAfterDays} onChange={(event) => setReminderAfterDays(event.target.value)}>{DAY_OPTIONS.map((days) => <option key={days} value={days}>{days} dias</option>)}</select></label>}
        </div>
        {!dueCustomers.length ? <p className="text-sm text-slate-500">Nenhum cliente está na lista de retorno agora.</p> : <div className="space-y-3">
          {dueCustomers.map((customer) => <article key={customer.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <div className="min-w-0 flex-1"><p className="font-medium">{customer.name}</p><p className="text-sm text-slate-500">Último atendimento: {dateLabel(customer.lastVisitAt)}</p></div>
            {whatsappUrl(customer.phone, customer.name) ? <a className="rounded-xl bg-emerald-700 px-4 py-3 text-center text-sm font-semibold text-white" href={whatsappUrl(customer.phone, customer.name)} target="_blank" rel="noreferrer">Lembrar no WhatsApp</a> : <span className="text-xs text-slate-500">Cadastre o telefone do cliente para abrir o WhatsApp.</span>}
          </article>)}
        </div>}
      </Card>

      <Card title="Menu de serviços e valores">
        <p className="mb-4 text-sm text-slate-500 dark:text-slate-300">Cadastre corte, barba, sobrancelha, combos e outros atendimentos. Selecionar serviços separados soma os preços; um combo pode ter seu próprio valor.</p>
        <div className="space-y-3">
          {!services.length && <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">Nenhum serviço no menu. Adicione os serviços que o estabelecimento oferece.</p>}
          {services.map((service) => {
            const missingPrice = Number(service.priceCents) <= 0;
            return <div key={service.id} className={`grid gap-3 rounded-xl border p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_9rem_auto_auto] sm:items-end ${missingPrice ? "border-amber-400 bg-amber-50/70 dark:border-amber-500 dark:bg-amber-950/20" : "border-slate-200 dark:border-slate-700"}`}>
              <label className="block text-sm">Serviço<input className={inputClass} value={service.name} maxLength={80} onChange={(event) => updateService(service.id, "name", event.target.value)} disabled={!canManage} /></label>
              <label className="block text-sm">Categoria<input className={inputClass} value={service.category} maxLength={40} onChange={(event) => updateService(service.id, "category", event.target.value)} disabled={!canManage} /></label>
              <label className="block text-sm">Preço (R$)<input className={inputClass} type="text" inputMode="decimal" value={priceDrafts[service.id] ?? formatPriceInput(service.priceCents)} onChange={(event) => { setPriceDrafts((current) => ({ ...current, [service.id]: event.target.value })); setCatalogDirty(true); }} onBlur={(event) => { updateService(service.id, "priceCents", parsePriceCents(event.target.value)); setPriceDrafts((current) => { const next = { ...current }; delete next[service.id]; return next; }); }} disabled={!canManage} /></label>
              <button type="button" className="min-h-12 rounded-xl border px-3 text-sm" disabled={!canManage} onClick={() => updateService(service.id, "active", service.active === false)}> {service.active === false ? "Ativar" : "Pausar"} </button>
              <button type="button" className="min-h-12 rounded-xl border border-red-300 px-3 text-sm text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40" disabled={!canManage} onClick={() => removeService(service.id)}>Excluir</button>
              {missingPrice && <p className="text-sm font-medium text-amber-800 dark:text-amber-200 sm:col-span-5">Preço inicial: informe o valor praticado pela barbearia e salve o menu antes de registrar atendimentos.</p>}
            </div>;
          })}
        </div>
        {canManage && <form className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_9rem_auto] sm:items-end" onSubmit={(event) => {
          event.preventDefault();
          if (!serviceName.trim()) return;
          setCatalogDirty(true);
          setServices((current) => [...current, { id: id(), name: serviceName.trim(), category: serviceCategory.trim() || "Geral", priceCents: parsePriceCents(servicePrice), active: true }]);
          setServiceName(""); setServicePrice("");
        }}>
          <label className="block text-sm">Novo serviço<input className={inputClass} value={serviceName} maxLength={80} onChange={(event) => setServiceName(event.target.value)} placeholder="Ex.: Sobrancelha" /></label>
          <label className="block text-sm">Categoria<input className={inputClass} value={serviceCategory} maxLength={40} onChange={(event) => setServiceCategory(event.target.value)} placeholder="Ex.: Outros" /></label>
          <label className="block text-sm">Preço (R$)<input className={inputClass} type="text" inputMode="decimal" value={servicePrice} onChange={(event) => setServicePrice(event.target.value)} /></label>
          <Button type="submit" secondary>Adicionar</Button>
        </form>}
        {canManage && <div className="mt-5"><Button disabled={busy} onClick={saveSettings}>Salvar menu de serviços</Button></div>}
      </Card>
    </div>
  );
}
