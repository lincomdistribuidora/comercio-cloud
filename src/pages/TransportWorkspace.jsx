import { useCallback, useEffect, useMemo, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
import { Card, Button, Field } from "../components/ui";

const KINDS = ["departments", "lines", "vehicleTypes", "vehicles", "dayTypes", "employees", "shifts", "operations", "attendance", "settings"];
const LABELS = {
  departments: "Diretorias e setores", lines: "Programação de linhas", vehicleTypes: "Tipos de veículos", vehicles: "Frota", dayTypes: "Tipos de dia",
  employees: "Funcionários", shifts: "Escalas", operations: "Operação", attendance: "Registro de ponto", settings: "Configurações",
};
const empty = {
  departments: { name: "", acronym: "", description: "", parentId: "", active: true },
  lines: { code: "", name: "", routeType: "circular", circularMode: "round_trip", vehicleTypeId: "", dayTypeIds: [], startDate: "", endDate: "", routeKml: "", notes: "", status: "draft", published: false, routeCoordinates: [] },
  vehicleTypes: { name: "", category: "convencional", seats: 0, airConditioned: false, accessible: false, active: true },
  vehicles: { prefix: "", vehicleTypeId: "", plate: "", status: "active", companyName: "", maintenanceDue: "", notes: "" },
  dayTypes: { code: "", name: "", weekdays: "", active: true },
  employees: { name: "", role: "driver", phone: "", email: "", employeeCode: "", departmentId: "", active: true },
  shifts: { serviceDate: "", departureTime: "", terminal: "", dayTypeId: "", lineId: "", vehicleTypeId: "", vehicleLabel: "", employeeId: "", employeeName: "", role: "driver", status: "planned", notes: "" },
  operations: { serviceDate: new Date().toISOString().slice(0, 10), lineId: "", vehicleLabel: "", employeeName: "", location: "", eventType: "delay", occurredAt: "", notes: "", status: "open" },
  attendance: { serviceDate: new Date().toISOString().slice(0, 10), time: new Date().toTimeString().slice(0, 5), employeeId: "", employeeName: "", eventType: "entry", location: "", notes: "" },
  settings: { dispatcherReminderMinutes: 15, terminalReminderMinutes: 10, attendanceEnabled: true, driverPortalEnabled: true, whatsappMessage: "Olá, {nome}. Você está escalado para a linha {linha} às {hora}, em {local}. A equipe aguarda sua apresentação." },
};
const employeeRoles = [["driver","Motorista"],["collector","Cobrador"],["inspector","Fiscal de terminal"],["dispatcher","Soltador de veículos"],["maintenance","Manutenção"],["planner","Planejamento"],["manager","Administrador"],["seller","Colaborador"]];

const typeLabels = { authority: "Órgão gestor · CETURB", union: "Sindicato · GVBUS", operator: "Empresa de ônibus" };
const transportManagementApi = httpsCallable(firebase.functions, "transportManagement");
const transportCommunicationsApi = httpsCallable(firebase.functions, "transportCommunications");

function Records({ rows, emptyText, onEdit, onDelete, onReuse, onWhatsApp, canWhatsApp, canEdit = true, canDelete = true }) {
  if (!rows.length) return <div className="rounded-xl border border-dashed border-slate-300 p-5 text-sm text-slate-500 dark:border-slate-700">{emptyText}</div>;
  return <div className="space-y-2">{rows.map(row => <article key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
    <div className="min-w-0"><strong>{row.code ? row.code + " · " : ""}{row.name || row.employeeName || row.location || row.serviceDate || row.eventType}</strong><p className="text-xs text-slate-500">{row.role || row.category || row.status || row.startDate || ""}{row.endDate ? " · até " + row.endDate : ""}</p></div>
    <div className="flex flex-wrap gap-2">{canEdit && <Button secondary onClick={() => onEdit(row)}>Editar</Button>}{onReuse && <Button secondary onClick={() => onReuse(row)}>Reaproveitar</Button>}{onWhatsApp && <Button secondary disabled={canWhatsApp && !canWhatsApp(row)} onClick={() => onWhatsApp(row)}>{canWhatsApp ? "Lembrete WhatsApp" : "WhatsApp"}</Button>}{canDelete && <Button secondary onClick={() => onDelete(row)}>Excluir</Button>}</div>
  </article>)}</div>;
}

export function TransportWorkspace({ tenantId, tenantName, data, member }) {
  const [requestedSection, setRequestedSection] = useState("lines");
  const can = (permission) => member?.role === "owner" || member?.permissions?.includes(permission) || member?.permissions?.includes("transport.manage");
  const enabledTransportModules = new Set(data?.settings?.enabledModules || []);
  const modulesForKind = {
    departments: ["transport_traffic_admin"], lines: ["transport_planning"], vehicleTypes: ["transport_fleet"],
    vehicles: ["transport_fleet", "maintenance"], dayTypes: ["transport_planning"], employees: ["transport_staff"],
    shifts: ["transport_scheduling", "transport_driver_portal", "transport_collector_portal"], operations: ["transport_traffic_ops", "transport_inspector_portal"], attendance: ["transport_workpoints", "transport_inspector_portal", "transport_driver_portal", "transport_collector_portal"],
    settings: ["transport_traffic_admin"],
  };
  const permissionsForKind = {
    departments: ["transport.admin"], lines: ["transport.plan"], vehicleTypes: ["transport.fleet"],
    vehicles: ["transport.fleet", "transport.maintenance"], dayTypes: ["transport.plan"], employees: ["transport.staff", "employees.manage"],
    shifts: ["transport.shifts"], operations: ["transport.operations"], attendance: ["transport.attendance"],
    settings: ["transport.admin"],
  };
  const hasFeature = (kind) => (modulesForKind[kind] || []).some((id) => enabledTransportModules.has(id));
  const canUseKind = (kind) => hasFeature(kind) && (permissionsForKind[kind] || []).some(can);
  const hasCommunicationModule = enabledTransportModules.has("transport_communications");
  const canCommunicate = hasCommunicationModule && can("transport.communicate");
  const [rows, setRows] = useState(Object.fromEntries(KINDS.map(kind => [kind, []])));
  const selfServiceRole = ["driver", "collector"].includes(member?.role);
  const readOnlyShiftRole = ["dispatcher", "inspector"].includes(member?.role);
  const visibleKinds = KINDS.filter(kind =>
    canUseKind(kind) &&
    (kind !== "attendance" || rows.settings[0]?.attendanceEnabled !== false) &&
    (!selfServiceRole || ["shifts", "attendance"].includes(kind))
  );
  const section = requestedSection === "communications" || visibleKinds.includes(requestedSection)
    ? requestedSection
    : visibleKinds[0] || (hasCommunicationModule ? "communications" : "lines");
  function setSection(next) {
    setRequestedSection(next);
    setDraft(empty[next] || empty.lines);
    setEditingId("");
    setError("");
    setMessage("");
  }
  const [sharedLines, setSharedLines] = useState([]);
  const [communications, setCommunications] = useState([]);
  const [communicationDirectory, setCommunicationDirectory] = useState([]);
  const [communicationError, setCommunicationError] = useState("");
  const [communicationBusy, setCommunicationBusy] = useState(false);
  const [communicationDraft, setCommunicationDraft] = useState({ channel: "internal", title: "", body: "", departmentIds: [], roles: [], targetTypes: [], targetTenantIds: [] });
  const transportType = data?.settings?.transportProfile?.customerType || "operator";
  const availableTargetTypes = transportType === "authority" ? ["union", "operator"] : transportType === "union" ? ["authority", "operator"] : ["authority", "union", "operator"];
  const [draft, setDraft] = useState(empty.lines);
  const [editingId, setEditingId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const lineById = useMemo(() => new Map(rows.lines.map(row => [row.id, row])), [rows.lines]);

  const refresh = useCallback(async () => {
    const result = await transportManagementApi({ action: "list", tenantId });
    const records = result.data?.records && typeof result.data.records === "object" ? result.data.records : {};
    setRows(Object.fromEntries(KINDS.map(kind => [kind, Array.isArray(records[kind]) ? records[kind] : []])));
    setSharedLines(Array.isArray(result.data?.sharedLines) ? result.data.sharedLines : []);
  }, [tenantId]);
  const refreshCommunications = useCallback(async () => {
    const result = await transportCommunicationsApi({ action: "list", tenantId });
    setCommunications(Array.isArray(result.data?.messages) ? result.data.messages : []);
    setCommunicationDirectory(Array.isArray(result.data?.directory) ? result.data.directory : []);
  }, [tenantId]);
  async function sendCommunication(event) {
    event.preventDefault();
    setCommunicationBusy(true); setCommunicationError("");
    try {
      await transportCommunicationsApi({ action: "send", tenantId, ...communicationDraft });
      setCommunicationDraft({ channel: communicationDraft.channel, title: "", body: "", departmentIds: [], roles: [], targetTypes: [], targetTenantIds: [] });
      await refreshCommunications();
    } catch (cause) { setCommunicationError(cause.message || "Não foi possível publicar o comunicado."); }
    finally { setCommunicationBusy(false); }
  }
  function toggleCommunicationValue(key, value, checked) {
    setCommunicationDraft(current => {
      const values = new Set(current[key] || []);
      checked ? values.add(value) : values.delete(value);
      return { ...current, [key]: [...values] };
    });
  }
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshCommunications().catch(cause => setCommunicationError(cause.message || "Não foi possível carregar os comunicados."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshCommunications]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh().catch(cause => setError(cause.message || "Não foi possível carregar os dados de transporte."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  async function save(event) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    const value = { ...draft };
    if (section === "dayTypes") value.weekdays = String(draft.weekdays || "").split(",").map(item => item.trim().toUpperCase()).filter(Boolean);
    if (section === "lines") value.dayTypeIds = String(draft.dayTypeIds || "").split(",").map(item => item.trim()).filter(Boolean);
    try {
      await transportManagementApi({ action: "save", tenantId, kind: section, id: section === "settings" ? "config" : editingId || undefined, record: value });
      await refresh(); setDraft(empty[section]); setEditingId(""); setMessage("Registro salvo.");
    } catch (cause) { setError(cause.message || "Não foi possível salvar."); }
    finally { setBusy(false); }
  }
  function edit(row) { setEditingId(row.id); setDraft({ ...empty[section], ...row, weekdays: Array.isArray(row.weekdays) ? row.weekdays.join(", ") : "", dayTypeIds: Array.isArray(row.dayTypeIds) ? row.dayTypeIds.join(", ") : "" }); setMessage(""); }
  async function remove(row) {
    if (!window.confirm("Excluir este registro?")) return;
    try { await transportManagementApi({ action: "delete", tenantId, kind: section, id: row.id }); await refresh(); }
    catch (cause) { setError(cause.message || "Não foi possível excluir."); }
  }
  function reuse(row) { setEditingId(""); setDraft({ ...empty.lines, ...row, id: undefined, published: false, sourceLineId: row.lineId || row.id, startDate: new Date().toISOString().slice(0,10), endDate: "", status: "draft" }); setMessage("Cópia preparada. Defina o início da nova vigência e salve."); }
  function importShared(row) { setSection("lines"); setEditingId(""); setDraft({ ...empty.lines, ...row, id: undefined, published: false, sourceLineId: row.tenantId + "_" + row.lineId, startDate: new Date().toISOString().slice(0,10), endDate: "" }); setMessage("Programação compartilhada copiada para edição local."); }
  function reminderDue(row) {
    const role = member?.role;
    const settings = rows.settings[0] || empty.settings;
    const minutes = role === "dispatcher" ? Number(settings.dispatcherReminderMinutes ?? 15) : role === "inspector" ? Number(settings.terminalReminderMinutes ?? 10) : member?.role === "owner" ? Number(settings.dispatcherReminderMinutes ?? 15) : 0;
    if (!minutes || !row.serviceDate || !row.departureTime) return false;
    const scheduled = new Date(row.serviceDate + "T" + row.departureTime + ":00").getTime();
    const remaining = scheduled - Date.now();
    return remaining <= minutes * 60000 && remaining >= 0;
  }
  function contact(row) {
    const employee = rows.employees.find(item => item.id === row.employeeId);
    const line = lineById.get(row.lineId);
    const phone = (employee?.phone || "").replace(/\D/g, "");
    if (!phone) { setError("Cadastre o telefone WhatsApp do funcionário para abrir a conversa."); return; }
    const settings = rows.settings[0] || empty.settings;
    const text = String(settings.whatsappMessage || empty.settings.whatsappMessage)
      .replaceAll("{nome}", row.employeeName || employee?.name || "")
      .replaceAll("{linha}", line?.code || line?.name || "")
      .replaceAll("{local}", row.terminal || (member?.role === "inspector" ? "terminal" : "garagem"))
      .replaceAll("{hora}", row.departureTime || "");
    window.open("https://wa.me/" + phone + "?text=" + encodeURIComponent(text), "_blank", "noopener,noreferrer");
  }
  const selected = rows[section] || [];
  const field = (key, label, type = "text", options = null) => <Field key={key} label={label}>
    {options ? <select value={draft[key] ?? ""} onChange={e => setDraft(current => ({ ...current, [key]: e.target.value }))}>{options.map(([value,text]) => <option key={value} value={value}>{text}</option>)}</select>
      : type === "checkbox" ? <input type="checkbox" checked={draft[key] === true} onChange={e => setDraft(current => ({ ...current, [key]: e.target.checked }))} />
      : <input type={type} value={draft[key] ?? ""} onChange={e => setDraft(current => ({ ...current, [key]: type === "number" ? Number(e.target.value) : e.target.value }))} />}
  </Field>;
  function renderForm() {
    if (section === "departments") return <>{field("name","Nome do setor/diretoria")}{field("acronym","Sigla (GEPLA, GECON...)")}{field("description","Responsabilidades")}{field("parentId","Setor superior (opcional)")}{field("active","Ativo","checkbox")}</>;
    if (section === "lines") return <>
      {field("code","Código da linha")}{field("name","Nome/itinerário")}
      {field("routeType","Formato da linha","select",[["circular","Circular"],["non_circular","Não circular"]])}
      {field("circularMode","Operação circular","select",[["round_trip","Bate e volta"],["continuous","Sem ponto final"]])}
      {field("vehicleTypeId","Tipo de veículo","select",[["","Selecione"],...rows.vehicleTypes.map(row => [row.id,row.name])])}
      {field("dayTypeIds","Tipos de dia (DU, SAB, DOM...)")}
      {field("startDate","Início da vigência","date")}{field("endDate","Fim da vigência","date")}
      <Field label="Importar extensão do Google Earth (.KML)"><input type="file" accept=".kml,application/vnd.google-earth.kml+xml" onChange={event => { const file = event.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => { const content = String(reader.result || ""); const blocks = [...content.matchAll(/<coordinates[^>]*>([\s\S]*?)<\/coordinates>/gi)].map(match => match[1]); const coordinates = blocks.flatMap(block => block.trim().split(/\s+/)).map(point => { const [longitude, latitude] = point.split(","); return Number.isFinite(Number(longitude)) && Number.isFinite(Number(latitude)) ? Number(longitude) + "," + Number(latitude) : ""; }).filter(Boolean).slice(0,10000); setDraft(current => ({ ...current, routeKml: file.name, routeCoordinates: coordinates })); }; reader.readAsText(file); }} /><span className="mt-1 block text-xs text-slate-500">{draft.routeKml ? draft.routeKml + " · " + (draft.routeCoordinates?.length || 0) + " pontos importados" : "Carregue um KML do Google Earth (até 10 mil pontos)."}</span></Field>
      {data?.settings?.transportProfile?.customerType === "authority" && field("published","Compartilhar programação com as empresas","checkbox")}
      {field("notes","Observações")}
    </>;
    if (section === "vehicleTypes") return <>{field("name","Tipo de veículo")}{field("category","Categoria","select",[["convencional","Convencional"],["articulado","Articulado"],["micro","Micro-ônibus"],["van","Van"],["acessivel","Mão na roda/acessível"],["other","Outro"]])}{field("seats","Capacidade de passageiros","number")}{field("airConditioned","Com ar-condicionado","checkbox")}{field("accessible","Acessível","checkbox")}{field("active","Ativo","checkbox")}</>;
    if (section === "vehicles") return <>{field("prefix","Prefixo do ônibus")}{field("vehicleTypeId","Tipo de veículo","select",[["","Selecione"],...rows.vehicleTypes.map(row => [row.id,row.name])])}{field("plate","Placa")}{field("status","Situação","select",[["active","Ativo"],["reserve","Reserva"],["maintenance","Em manutenção"],["inactive","Inativo"]])}{field("companyName","Empresa/garagem")}{field("maintenanceDue","Próxima revisão","date")}{field("notes","Observações")}</>;
    if (section === "dayTypes") return <>{field("code","Sigla (ex.: DU, SAB, DOM, ATI, FRD)")}{field("name","Descrição")}{field("weekdays","Dias da semana separados por vírgula (SEG, TER...)")}{field("active","Ativo","checkbox")}</>;
    if (section === "employees") return <>{field("name","Nome")}{field("role","Função","select",employeeRoles)}{field("departmentId","Diretoria/setor","select",[["","Sem diretoria/setor"],...rows.departments.map(row => [row.id,row.acronym ? row.acronym + " · " + row.name : row.name])])}{field("employeeCode","Matrícula")}{field("phone","WhatsApp")}{field("email","E-mail","email")}{field("active","Ativo","checkbox")}</>;
    if (section === "shifts") return <>{field("serviceDate","Data de operação","date")}{field("departureTime","Horário de saída","time")}{field("terminal","Garagem / terminal")}{field("dayTypeId","Tipo de dia","select",[["","Selecione"],...rows.dayTypes.map(row => [row.id,row.code + " · " + row.name])])}{field("lineId","Linha","select",[["","Selecione"],...rows.lines.map(row => [row.id,row.code + " · " + row.name])])}{field("vehicleTypeId","Tipo de veículo","select",[["","Selecione"],...rows.vehicleTypes.map(row => [row.id,row.name])])}{field("vehicleId","Ônibus da frota","select",[["","Sem veículo/reserva"],...rows.vehicles.filter(row => row.status === "active" || row.status === "reserve").map(row => [row.id,row.prefix])])}{field("vehicleLabel","Prefixo/veículo")}{field("employeeId","Funcionário","select",[["","Sem funcionário/reserva"],...rows.employees.map(row => [row.id,row.name])])}{field("employeeName","Nome do funcionário")}{field("role","Função","select",employeeRoles)}{field("status","Situação","select",[["planned","Programada"],["reserve","Reserva"],["open","Furada"],["active","Em operação"],["completed","Concluída"]])}{field("notes","Observações")}</>;
    if (section === "attendance") return <>{field("serviceDate","Data","date")}{field("time","Horário","time")}{field("employeeId","Funcionário","select",[["","Selecione"],...rows.employees.map(row => [row.id,row.name])])}{field("employeeName","Nome do funcionário")}{field("eventType","Marcação","select",[["entry","Entrada"],["exit","Saída"],["break_start","Início de intervalo"],["break_end","Fim de intervalo"]])}{field("location","Local")}{field("notes","Observações")}</>;
    if (section === "operations") return <>{field("serviceDate","Data","date")}{field("lineId","Linha","select",[["","Selecione"],...rows.lines.map(row => [row.id,row.code + " · " + row.name])])}{field("vehicleLabel","Prefixo/veículo")}{field("employeeName","Funcionário")}{field("location","Local / terminal / garagem")}{field("eventType","Ocorrência","select",[["delay","Atraso"],["employee_swap","Troca de funcionário"],["vehicle_swap","Troca de veículo"],["maintenance","Manutenção/socorro"],["inspection","Vistoria"],["absence","Ausência"],["other","Outro"]])}{field("occurredAt","Horário","time")}{field("status","Situação","select",[["open","Aberta"],["resolved","Resolvida"]])}{field("notes","Relato")}</>;
    return <>{field("attendanceEnabled","Permitir registro de ponto","checkbox")}{field("driverPortalEnabled","Portal de motorista e cobrador","checkbox")}{field("dispatcherReminderMinutes","Aviso na garagem (minutos)","number")}{field("terminalReminderMinutes","Aviso no terminal (minutos)","number")}<Field label="Mensagem WhatsApp"><textarea rows="4" value={draft.whatsappMessage || ""} onChange={e => setDraft(current => ({...current,whatsappMessage:e.target.value}))}/><span className="mt-1 block text-xs text-slate-500">Variáveis: {"{nome}"}, {"{linha}"}, {"{local}"} e {"{hora}"}.</span></Field></>;
  }
  function renderCommunications() {
    const internalSelected = communicationDraft.departmentIds.length || communicationDraft.roles.length;
    const directory = communicationDirectory.filter(item => availableTargetTypes.includes(item.customerType));
    const mayPublish = canCommunicate;
    return <div className="space-y-5">
      {communicationError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-200">{communicationError}</p>}
      {mayPublish && <Card title="Novo comunicado" description="Publique avisos internos por diretoria/função ou encaminhe notícias às organizações de transporte da região.">
        <form onSubmit={sendCommunication} className="space-y-4">
          <Field label="Canal"><select value={communicationDraft.channel} onChange={event => setCommunicationDraft(current => ({...current, channel:event.target.value, departmentIds:[], roles:[], targetTypes:[], targetTenantIds:[]}))}><option value="internal">Interno desta organização</option><option value="regional">Entre organizações do transporte</option></select></Field>
          <Field label="Título"><input required minLength={3} maxLength={140} value={communicationDraft.title} onChange={event => setCommunicationDraft(current => ({...current,title:event.target.value}))}/></Field>
          <Field label="Comunicado"><textarea required minLength={3} maxLength={6000} rows="5" value={communicationDraft.body} onChange={event => setCommunicationDraft(current => ({...current,body:event.target.value}))}/></Field>
          {communicationDraft.channel === "internal" ? <div className="grid gap-4 md:grid-cols-2">
            <fieldset className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><legend className="px-1 text-sm font-semibold">Diretorias/setores</legend>
              {rows.departments.length ? rows.departments.map(item => <label key={item.id} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" className="w-auto" checked={communicationDraft.departmentIds.includes(item.id)} onChange={event => toggleCommunicationValue("departmentIds",item.id,event.target.checked)}/>{item.acronym ? item.acronym+" · " : ""}{item.name}</label>) : <p className="text-xs text-slate-500">Cadastre diretorias na aba correspondente para filtrar por setor.</p>}
            </fieldset>
            <fieldset className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><legend className="px-1 text-sm font-semibold">Funções</legend>
              {employeeRoles.map(([role,label]) => <label key={role} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" className="w-auto" checked={communicationDraft.roles.includes(role)} onChange={event => toggleCommunicationValue("roles",role,event.target.checked)}/>{label}</label>)}
            </fieldset>
            <p className="text-xs text-slate-500 md:col-span-2">{internalSelected ? "O aviso será exibido a quem estiver em qualquer setor ou função marcada." : "Sem filtros, o comunicado será exibido para todos os funcionários da organização."}</p>
          </div> : <div className="space-y-3">
            <fieldset className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><legend className="px-1 text-sm font-semibold">Categorias destinatárias</legend>
              {availableTargetTypes.map(type => <label key={type} className="mr-4 inline-flex items-center gap-2 py-1 text-sm"><input type="checkbox" className="w-auto" checked={communicationDraft.targetTypes.includes(type)} onChange={event => toggleCommunicationValue("targetTypes",type,event.target.checked)}/>{typeLabels[type]}</label>)}
            </fieldset>
            <fieldset className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><legend className="px-1 text-sm font-semibold">Organizações específicas da região</legend>
              {directory.length ? <div className="grid gap-1 sm:grid-cols-2">{directory.map(item => <label key={item.id} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" className="w-auto" checked={communicationDraft.targetTenantIds.includes(item.id)} onChange={event => toggleCommunicationValue("targetTenantIds",item.id,event.target.checked)}/>{item.name} <span className="text-xs text-slate-500">· {typeLabels[item.customerType]}</span></label>)}</div> : <p className="text-xs text-slate-500">Ainda não há outras organizações de transporte aprovadas nesta região.</p>}
            </fieldset>
            <p className="text-xs text-slate-500">Você pode selecionar uma categoria inteira, organizações específicas ou combinar as opções.</p>
          </div>}
          <Button disabled={communicationBusy}>{communicationBusy ? "Publicando…" : "Publicar comunicado"}</Button>
        </form>
      </Card>}
      <Card title="Comunicados e notícias">
        <p className="mb-4 text-sm text-slate-500 dark:text-slate-300">Os avisos internos são filtrados pelo setor/função do funcionário. As mensagens regionais são restritas às organizações selecionadas e à região.</p>
        {communications.length ? <div className="space-y-3">{communications.map(item => <article key={item.channel+":"+item.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <div className="flex flex-wrap items-center justify-between gap-2"><strong>{item.title}</strong><span className="rounded-full bg-cyan-50 px-2 py-1 text-xs text-cyan-800 dark:bg-cyan-950/50 dark:text-cyan-200">{item.channel === "regional" ? "Entre organizações" : "Interno"}</span></div>
          <p className="mt-1 text-xs text-slate-500">{item.senderOrganization || tenantName}{item.senderName ? " · "+item.senderName : ""}{item.channel === "regional" && item.targetTypes?.length ? " · Para: "+item.targetTypes.map(type=>typeLabels[type]||type).join(", ") : ""}{item.createdAt ? " · "+new Date(item.createdAt).toLocaleString("pt-BR") : ""}</p>
          <p className="mt-3 whitespace-pre-wrap text-sm">{item.body}</p>
        </article>)}</div> : <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-700">Nenhum comunicado disponível para seu perfil.</p>}
      </Card>
    </div>;
  }

  if (!visibleKinds.length && !hasCommunicationModule) return <main className="rounded-xl border border-slate-200 p-5 text-sm text-slate-500 dark:border-slate-700">Nenhum módulo operacional do transporte está habilitado para este perfil.</main>;

  return <main className="space-y-5">
    <header><p className="text-xs font-semibold uppercase tracking-wide text-brand">Transporte coletivo · {tenantName}</p><h1 className="text-3xl font-bold">Planejamento e operação</h1><p className="mt-2 text-sm text-slate-500 dark:text-slate-300">Organize linhas, vigências, tipos de dia, frota, escalas e ocorrências do Transcol. Os cadastros podem ser reaproveitados em novas programações.</p></header>
    <nav className="flex flex-wrap gap-2">{visibleKinds.map(kind => <Button key={kind} secondary={section !== kind} onClick={() => setSection(kind)}>{kind === "vehicles" && enabledTransportModules.has("maintenance") && !enabledTransportModules.has("transport_fleet") ? "Manutenção de frota" : LABELS[kind]}</Button>)}{hasCommunicationModule && <Button secondary={section !== "communications"} onClick={() => setSection("communications")}>Comunicação</Button>}</nav>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-200">{error}</p>}
    {message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200">{message}</p>}
    {section === "communications" ? renderCommunications() : <>
    {!(selfServiceRole && section === "shifts") && !(readOnlyShiftRole && section === "shifts") && <Card title={editingId ? "Editar " + LABELS[section].toLowerCase() : "Novo cadastro · " + LABELS[section].toLowerCase()}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        {renderForm()}
        <div className="sm:col-span-2 flex gap-2"><Button disabled={busy}>{busy ? "Salvando…" : editingId ? "Salvar alterações" : "Salvar cadastro"}</Button>{editingId && <Button type="button" secondary onClick={() => { setDraft(empty[section]); setEditingId(""); }}>Cancelar edição</Button>}</div>
      </form>
    </Card>}
    {section === "shifts" && (selfServiceRole || readOnlyShiftRole) && <p className="rounded-xl border border-sky-400/40 bg-sky-50 p-4 text-sm text-sky-900 dark:bg-sky-950/30 dark:text-sky-100">{selfServiceRole ? "Esta tela mostra somente sua escala. Registre seu ponto na aba correspondente." : "Seu perfil pode consultar a escala e enviar lembretes; alterações de escala ficam com o planejamento/gestão."}</p>}
    <Card title={LABELS[section]}>
      {selected.length === 0 && <p className="mb-3 text-sm text-slate-500">Ainda não há cadastros. Comece pelo formulário acima; depois eles poderão ser selecionados nas outras etapas.</p>}
      <Records rows={selected} emptyText="Nenhum registro encontrado." onEdit={edit} onDelete={remove} onReuse={section === "lines" ? reuse : null} onWhatsApp={section === "shifts" && can("transport.operations") ? contact : null} canWhatsApp={section === "shifts" && can("transport.operations") ? reminderDue : null} canEdit={!(selfServiceRole || (readOnlyShiftRole && section === "shifts") || (selfServiceRole && section === "attendance"))} canDelete={!(selfServiceRole || (readOnlyShiftRole && section === "shifts"))}/>
    </Card>
    {section === "lines" && sharedLines.length > 0 && <Card title="Programações publicadas por órgãos gestores"><p className="mb-3 text-sm text-slate-500">Use uma programação regional como base e mantenha sua vigência e escala locais.</p><Records rows={sharedLines} emptyText="" onEdit={() => {}} onDelete={() => {}} onReuse={importShared} canEdit={false} canDelete={false} /></Card>}
    {section === "operations" && <p className="rounded-xl border border-amber-400/40 bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">Lembretes iniciais: {rows.settings[0]?.dispatcherReminderMinutes ?? 15} min para soltura na garagem e {rows.settings[0]?.terminalReminderMinutes ?? 10} min para fiscais no terminal. O WhatsApp abre preenchido e exige o envio pelo usuário.</p>}
    </>}
  </main>;
}
