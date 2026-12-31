import {TransportOperationalWorkspace,OperationalConfiguration} from "../components/TransportOperationalWorkspace";
import {DEFAULT_OPER_CONFIG,classifyPrefix} from "../domain/transportOperationalRules";
import { useCallback, useEffect, useMemo, useState } from "react";
import { httpsCallable } from "../infrastructure/mirrorCallable.js";
import { firebase } from "../infrastructure/firebase";
import { Card, Button, Field } from "../components/ui";
import { TransportPontualCatalog, TransportWorkRules, TransportEmployeeImporter } from "../components/TransportPlanningTools";
import { TransportScaleWorkspace } from "../components/TransportScaleWorkspace";
import { useTranslation } from "react-i18next";

const KINDS = ["departments", "lines", "vehicleTypes", "vehicles", "dayTypes", "employees", "shifts", "operations", "attendance", "settings"];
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
const employeeRoles = [["driver","Motorista"],["collector","Cobrador"],["inspector","Fiscal de terminal"],["dispatcher","Assistente de Tráfego"],["scheduler","Escalante"],["monitor","Videomonitoramento"],["legal","Jurídico"],["maintenance","Manutenção"],["planner","Planejamento"],["manager","Administrador"],["seller","Colaborador"]];


const transportManagementApi = httpsCallable(firebase.functions, "transportManagement");
const transportCommunicationsApi = httpsCallable(firebase.functions, "transportCommunications");

function Records({ rows, emptyText, onEdit, onDelete, onReuse, onWhatsApp, canWhatsApp, canEdit = true, canDelete = true }) {
  const { t } = useTranslation();
  if (!rows.length) return <div className="rounded-xl border border-dashed border-slate-300 p-5 text-sm text-slate-500 dark:border-slate-700">{emptyText}</div>;
  return <div className="space-y-2">{rows.map(row => <article key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
    <div className="min-w-0"><strong>{row.code ? row.code + " · " : ""}{row.name || row.employeeName || row.location || row.serviceDate || row.eventType}</strong><p className="text-xs text-slate-500">{[row.employeeCode ? "Matrícula " + row.employeeCode : "",row.role || row.category || row.status || row.startDate || ""].filter(Boolean).join(" · ")}{row.endDate ? " · até " + row.endDate : ""}</p></div>
    <div className="flex flex-wrap gap-2">{canEdit && <Button secondary onClick={() => onEdit(row)}>{t("transportWorkspace.edit")}</Button>}{onReuse && <Button secondary onClick={() => onReuse(row)}>{t("transportWorkspace.reuse")}</Button>}{onWhatsApp && <Button secondary disabled={canWhatsApp && !canWhatsApp(row)} onClick={() => onWhatsApp(row)}>{canWhatsApp ? t("transportWorkspace.whatsappReminder") : t("transportWorkspace.whatsapp")}</Button>}{canDelete && <Button secondary onClick={() => onDelete(row)}>{t("transportWorkspace.delete")}</Button>}</div>
  </article>)}</div>;
}

export function TransportWorkspace({ tenantId, tenantName, data, member }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "ja" ? "ja-JP" : i18n.language === "en" ? "en-US" : "pt-BR";
  const LABELS = Object.fromEntries(KINDS.map(kind => [kind, t(`transportWorkspace.sections.${kind}`)]));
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
  const explicit=p=>member?.role==="owner"||member?.permissions?.includes(p);
  const videoManage=enabledTransportModules.has("transport_video")&&explicit("transport.video");
  const videoAllowed=videoManage||enabledTransportModules.has("transport_video")&&explicit("transport.video.request");
  const legalAllowed=enabledTransportModules.has("transport_legal")&&explicit("transport.legal");
  const specialKinds=[...(videoAllowed?["video"]:[]),...(legalAllowed?["legal"]:[])];
  const section = (requestedSection === "communications" && hasCommunicationModule) || visibleKinds.includes(requestedSection)||specialKinds.includes(requestedSection)
    ? requestedSection
    : visibleKinds[0] || specialKinds[0] || (hasCommunicationModule ? "communications" : "lines");
  function setSection(next) {
    setRequestedSection(next);
    setDraft(empty[next] || empty.lines);
    setEditingId("");
    setError("");
    setMessage("");
    setEmployeeSearch(""); setEmployeePage(0);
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
  const [employeeCursor, setEmployeeCursor] = useState("");
  const [employeeLoading, setEmployeeLoading] = useState(false);
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [employeePage, setEmployeePage] = useState(0);
  const [operConfig,setOperConfig]=useState(DEFAULT_OPER_CONFIG);
  const canFleetConfig=enabledTransportModules.has("transport_fleet") && can("transport.fleet");
  const refreshOperConfig=useCallback(()=>{if(canFleetConfig)void transportManagementApi({action:"operGetConfig",tenantId}).then(r=>setOperConfig(r.data.record)).catch(()=>{});},[tenantId,canFleetConfig]);
  useEffect(()=>{refreshOperConfig();},[refreshOperConfig]);
  const lineById = useMemo(() => new Map(rows.lines.map(row => [row.id, row])), [rows.lines]);

  const refresh = useCallback(async () => {
    const result = await transportManagementApi({ action: "list", tenantId });
    const records = result.data?.records && typeof result.data.records === "object" ? result.data.records : {};
    setRows(Object.fromEntries(KINDS.map(kind => [kind, Array.isArray(records[kind]) ? records[kind] : []])));
    setSharedLines(Array.isArray(result.data?.sharedLines) ? result.data.sharedLines : []);
    setEmployeeCursor(result.data?.employeeCursor || "");
    setEmployeePage(0);
  }, [tenantId]);
  async function loadEmployees(all = false) {
    setEmployeeLoading(true); setError("");
    let next = employeeCursor;
    try {
      do {
        const response = (await transportManagementApi({action:"listEmployeesPage",tenantId,cursor:next})).data;
        setRows(current => ({...current,employees:[...new Map([...current.employees,...response.rows].map(item=>[item.id,item])).values()]}));
        next = response.nextCursor || "";
        setEmployeeCursor(next);
      } while (all && next);
    } catch (cause) { setError(cause.message || t("transportWorkspace.loadDataError")); }
    finally { setEmployeeLoading(false); }
  }
  const filteredEmployees = useMemo(() => {
    const query = employeeSearch.trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{M}/gu,"");
    const match = row => [row.name,row.employeeCode].join(" ").toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{M}/gu,"").includes(query);
    return rows.employees.filter(match).sort((a,b)=>(a.name||"").localeCompare(b.name||"","pt-BR"));
  },[rows.employees,employeeSearch]);
  const employeeOptions = useMemo(() => {
    const options = filteredEmployees.slice(0,100);
    const current = rows.employees.find(item=>item.id===draft.employeeId);
    if(current&&!options.some(item=>item.id===current.id))options.unshift(current);
    return options.map(item=>[item.id,[item.employeeCode,item.name].filter(Boolean).join(" · ")]);
  },[filteredEmployees,rows.employees,draft.employeeId]);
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
    } catch (cause) { setCommunicationError(cause.message || t("transportWorkspace.publishError")); }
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
      if(hasCommunicationModule) void refreshCommunications().catch(cause => setCommunicationError(cause.message || t("transportWorkspace.loadCommunicationsError")));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshCommunications, t, hasCommunicationModule]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh().catch(cause => setError(cause.message || t("transportWorkspace.loadDataError")));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh, t]);

  async function save(event) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    const value = { ...draft };
    if (section === "dayTypes") value.weekdays = String(draft.weekdays || "").split(",").map(item => item.trim().toUpperCase()).filter(Boolean);
    if (section === "lines") value.dayTypeIds = String(draft.dayTypeIds || "").split(",").map(item => item.trim()).filter(Boolean);
    try {
      const saved=await transportManagementApi({ action: "save", tenantId, kind: section, id: section === "settings" ? "config" : editingId || undefined, record: value });
      await refresh(); setDraft(empty[section]); setEditingId(""); setMessage(t("transportWorkspace.recordSaved")+(saved.data?.warnings?.length?" · Atenção: "+saved.data.warnings.join(" "):""));
    } catch (cause) { setError(cause.message || t("transportWorkspace.saveError")); }
    finally { setBusy(false); }
  }
  function edit(row) { setEditingId(row.id); setDraft({ ...empty[section], ...row, weekdays: Array.isArray(row.weekdays) ? row.weekdays.join(", ") : "", dayTypeIds: Array.isArray(row.dayTypeIds) ? row.dayTypeIds.join(", ") : "" }); setMessage(""); }
  async function remove(row) {
    if (!window.confirm(t("transportWorkspace.confirmDelete"))) return;
    try { await transportManagementApi({ action: "delete", tenantId, kind: section, id: row.id }); await refresh(); }
    catch (cause) { setError(cause.message || t("transportWorkspace.deleteError")); }
  }
  function reuse(row) { setEditingId(""); setDraft({ ...empty.lines, ...row, id: undefined, published: false, sourceLineId: row.lineId || row.id, startDate: new Date().toISOString().slice(0,10), endDate: "", status: "draft" }); setMessage(t("transportWorkspace.copyPrepared")); }
  function importShared(row) { setSection("lines"); setEditingId(""); setDraft({ ...empty.lines, ...row, id: undefined, published: false, sourceLineId: row.tenantId + "_" + row.lineId, startDate: new Date().toISOString().slice(0,10), endDate: "" }); setMessage(t("transportWorkspace.sharedCopied")); }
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
    if (!phone) { setError(t("transportWorkspace.phoneRequired")); return; }
    const settings = rows.settings[0] || empty.settings;
    const text = String(settings.whatsappMessage || empty.settings.whatsappMessage)
      .replaceAll("{nome}", row.employeeName || employee?.name || "")
      .replaceAll("{linha}", line?.code || line?.name || "")
      .replaceAll("{local}", row.terminal || (member?.role === "inspector" ? "terminal" : "garagem"))
      .replaceAll("{hora}", row.departureTime || "");
    window.open("https://wa.me/" + phone + "?text=" + encodeURIComponent(text), "_blank", "noopener,noreferrer");
  }
  const selected = section === "employees" ? filteredEmployees.slice(employeePage*50,(employeePage+1)*50) : rows[section] || [];
  const fieldLabels = { "Nome do setor/diretoria":"departmentName", "Sigla (GEPLA, GECON...)":"acronym", "Responsabilidades":"responsibilities", "Setor superior (opcional)":"parentDepartment", "Ativo":"active", "Código da linha":"lineCode", "Nome/itinerário":"lineName", "Formato da linha":"routeFormat", "Operação circular":"circularMode", "Tipo de veículo":"vehicleType", "Selecione":"select", "Tipos de dia (DU, SAB, DOM...)":"dayTypes", "Início da vigência":"startDate", "Fim da vigência":"endDate", "Importar extensão do Google Earth (.KML)":"importKml", "Compartilhar programação com as empresas":"shareProgram", "Observações":"notes", "Categoria":"category", "Capacidade de passageiros":"seats", "Com ar-condicionado":"airConditioned", "Acessível":"accessible", "Prefixo do ônibus":"busPrefix", "Placa":"plate", "Situação":"status", "Empresa/garagem":"companyGarage", "Próxima revisão":"maintenanceDue", "Sigla (ex.: DU, SAB, DOM, ATI, FRD)":"dayTypeCode", "Descrição":"description", "Dias da semana separados por vírgula (SEG, TER...)":"weekdays", "Nome":"name", "Função":"role", "Diretoria/setor":"department", "Sem diretoria/setor":"noDepartment", "Matrícula":"employeeCode", "WhatsApp":"whatsapp", "Data de operação":"serviceDate", "Horário de saída":"departureTime", "Garagem / terminal":"garageTerminal", "Linha":"line", "Ônibus da frota":"fleetBus", "Sem veículo/reserva":"noVehicle", "Prefixo/veículo":"vehiclePrefix", "Funcionário":"employee", "Sem funcionário/reserva":"noEmployee", "Data":"date", "Horário":"time", "Marcação":"timeEvent", "Local":"location", "Local / terminal / garagem":"location", "Ocorrência":"incident", "Relato":"report", "Permitir registro de ponto":"allowAttendance", "Portal de motorista e cobrador":"driverPortal", "Aviso na garagem (minutos)":"garageReminder", "Aviso no terminal (minutos)":"terminalReminder" };
  const mandatory = {departments:["name"],lines:["code","name","routeType"],vehicleTypes:["name","category"],vehicles:["prefix"],dayTypes:["code","name"],employees:["name","employeeCode","role"],shifts:["serviceDate","dayTypeId","lineId"],operations:["serviceDate","eventType","location"],attendance:["serviceDate","time","employeeId","eventType"]};
  const field = (key, label, type = "text", options = null) => {
    const required=(mandatory[section]||[]).includes(key);
    const prefixBad=section==="vehicles"&&key==="prefix"&&draft.prefix&&!classifyPrefix(draft.prefix,operConfig).valid;
    const prefixLevel=operConfig.validation?.prefix||"warn";
    const style=prefixBad&&prefixLevel!=="off"?(prefixLevel==="required"?"!border-red-500":"!border-amber-500"):required?(String(draft[key]??"").trim()?"!border-emerald-500":"!border-red-500"):"";
    const change=e=>setDraft(current=>({...current,[key]:type==="number"?Number(e.target.value):e.target.value,...(key==="employeeId"?{employeeName:rows.employees.find(item=>item.id===e.target.value)?.name||""}:{})}));
    return <Field key={key} required={required} hint={prefixBad&&prefixLevel!=="off"?"Prefixo fora do padrão configurado.":undefined} label={t(`transportWorkspace.fields.${fieldLabels[label] || "generic"}`, { defaultValue: label })}>
      {options ? <select required={required} className={style} value={draft[key] ?? ""} onChange={change}>{options.map(([value,text]) => <option key={value} value={value}>{t(`transportWorkspace.values.${value}`, { defaultValue: text })}</option>)}</select>
        : type === "checkbox" ? <input type="checkbox" checked={draft[key] === true} onChange={e => setDraft(current => ({ ...current, [key]: e.target.checked }))}/>
        : <input required={required} className={style} type={type} value={draft[key] ?? ""} onChange={change}/>}
    </Field>;
  };
  function renderForm() {
    if (section === "departments") return <>{field("name","Nome do setor/diretoria")}{field("acronym","Sigla (GEPLA, GECON...)")}{field("description","Responsabilidades")}{field("parentId","Setor superior (opcional)")}{field("active","Ativo","checkbox")}</>;
    if (section === "lines") return <>
      {field("code","Código da linha")}{field("name","Nome/itinerário")}
      {field("routeType","Formato da linha","select",[["circular","Circular"],["non_circular","Não circular"]])}
      {field("circularMode","Operação circular","select",[["round_trip","Bate e volta"],["continuous","Sem ponto final"]])}
      {field("vehicleTypeId","Tipo de veículo","select",[["","Selecione"],...rows.vehicleTypes.map(row => [row.id,row.name])])}
      {field("dayTypeIds","Tipos de dia (DU, SAB, DOM...)")}
      {field("startDate","Início da vigência","date")}{field("endDate","Fim da vigência","date")}
      <Field label={t("transportWorkspace.fields.importKml")}><input type="file" accept=".kml,application/vnd.google-earth.kml+xml" onChange={event => { const file = event.target.files?.[0]; if (!file) return; if (file.size > 2 * 1024 * 1024) { setError("Use o catálogo Itinerários Pontual (KML) para arquivos grandes."); event.target.value = ""; return; } const reader = new FileReader(); reader.onload = () => { const content = String(reader.result || ""); if ((content.match(/<LineString\b/gi) || []).length !== 1) { setError("O arquivo contém vários trajetos. Use o catálogo Itinerários Pontual (KML) para importar vigências."); return; } const trajectory = content.match(/<LineString\b[^>]*>[\s\S]*?<\/LineString>/i)?.[0] || ""; const blocks = [...trajectory.matchAll(/<coordinates[^>]*>([\s\S]*?)<\/coordinates>/gi)].map(match => match[1]); const coordinates = blocks.flatMap(block => block.trim().split(/\s+/)).map(point => { const [longitude, latitude] = point.split(","); return Number.isFinite(Number(longitude)) && Number.isFinite(Number(latitude)) ? Number(longitude) + "," + Number(latitude) : ""; }).filter(Boolean).slice(0,10000); setDraft(current => ({ ...current, routeKml: file.name, routeCoordinates: coordinates })); }; reader.readAsText(file); }} /><span className="mt-1 block text-xs text-slate-500">{draft.routeKml ? draft.routeKml + " · " + (draft.routeCoordinates?.length || 0) + " " + t("transportWorkspace.selectedPoints", { count: draft.routeCoordinates?.length || 0 }) : t("transportWorkspace.kmlHelp")}</span></Field>
      {data?.settings?.transportProfile?.customerType === "authority" && field("published","Compartilhar programação com as empresas","checkbox")}
      {field("notes","Observações")}
    </>;
    if (section === "vehicleTypes") return <>{field("name","Tipo de veículo")}{field("category","Categoria","select",[["convencional","Convencional"],["articulado","Articulado"],["micro","Micro-ônibus"],["van","Van"],["acessivel","Mão na roda/acessível"],["other","Outro"]])}{field("seats","Capacidade de passageiros","number")}{field("airConditioned","Com ar-condicionado","checkbox")}{field("accessible","Acessível","checkbox")}{field("active","Ativo","checkbox")}</>;
    if (section === "vehicles") return <>{field("prefix","Prefixo do ônibus")}{field("vehicleTypeId","Tipo de veículo","select",[["","Selecione"],...rows.vehicleTypes.map(row => [row.id,row.name])])}{field("plate","Placa")}{field("status","Situação","select",[["active","Ativo"],["reserve","Reserva"],["maintenance","Em manutenção"],["inactive","Inativo"]])}{field("companyName","Empresa/garagem")}{field("maintenanceDue","Próxima revisão","date")}{field("notes","Observações")}</>;
    if (section === "dayTypes") return <>{field("code","Sigla (ex.: DU, SAB, DOM, ATI, FRD)")}{field("name","Descrição")}{field("weekdays","Dias da semana separados por vírgula (SEG, TER...)")}{field("active","Ativo","checkbox")}</>;
    if (section === "employees") return <>{field("name","Nome")}{field("role","Função","select",employeeRoles)}{field("departmentId","Diretoria/setor","select",[["","Sem diretoria/setor"],...rows.departments.map(row => [row.id,row.acronym ? row.acronym + " · " + row.name : row.name])])}{field("employeeCode","Matrícula")}{field("phone","WhatsApp")}{field("email","E-mail","email")}{field("active","Ativo","checkbox")}</>;
    if (section === "shifts") return <>{field("serviceDate","Data de operação","date")}{field("departureTime","Horário de saída","time")}{field("terminal","Garagem / terminal")}{field("dayTypeId","Tipo de dia","select",[["","Selecione"],...rows.dayTypes.map(row => [row.id,row.code + " · " + row.name])])}{field("lineId","Linha","select",[["","Selecione"],...rows.lines.map(row => [row.id,row.code + " · " + row.name])])}{field("vehicleTypeId","Tipo de veículo","select",[["","Selecione"],...rows.vehicleTypes.map(row => [row.id,row.name])])}{field("vehicleId","Ônibus da frota","select",[["","Sem veículo/reserva"],...rows.vehicles.filter(row => row.status === "active" || row.status === "reserve").map(row => [row.id,row.prefix])])}{field("vehicleLabel","Prefixo/veículo")}{field("employeeId","Funcionário","select",[["","Sem funcionário/reserva"],...employeeOptions])}{field("employeeName","Nome do funcionário")}{field("role","Função","select",employeeRoles)}{field("status","Situação","select",[["planned","Programada"],["reserve","Reserva"],["open","Furada"],["active","Em operação"],["completed","Concluída"]])}{field("notes","Observações")}</>;
    if (section === "attendance") return <>{field("serviceDate","Data","date")}{field("time","Horário","time")}{field("employeeId","Funcionário","select",[["","Selecione"],...employeeOptions])}{field("employeeName","Nome do funcionário")}{field("eventType","Marcação","select",[["entry","Entrada"],["exit","Saída"],["break_start","Início de intervalo"],["break_end","Fim de intervalo"]])}{field("location","Local")}{field("notes","Observações")}</>;
    if (section === "operations") return <>{field("serviceDate","Data","date")}{field("lineId","Linha","select",[["","Selecione"],...rows.lines.map(row => [row.id,row.code + " · " + row.name])])}{field("vehicleLabel","Prefixo/veículo")}{field("employeeName","Funcionário")}{field("location","Local / terminal / garagem")}{field("eventType","Ocorrência","select",[["delay","Atraso"],["employee_swap","Troca de funcionário"],["vehicle_swap","Troca de veículo"],["maintenance","Manutenção/socorro"],["inspection","Vistoria"],["absence","Ausência"],["other","Outro"]])}{field("occurredAt","Horário","time")}{field("status","Situação","select",[["open","Aberta"],["resolved","Resolvida"]])}{field("notes","Relato")}</>;
    return <>{field("attendanceEnabled","Permitir registro de ponto","checkbox")}{field("driverPortalEnabled","Portal de motorista e cobrador","checkbox")}{field("dispatcherReminderMinutes","Aviso na garagem (minutos)","number")}{field("terminalReminderMinutes","Aviso no terminal (minutos)","number")}<Field label="Mensagem WhatsApp"><textarea rows="4" value={draft.whatsappMessage || ""} onChange={e => setDraft(current => ({...current,whatsappMessage:e.target.value}))}/><span className="mt-1 block text-xs text-slate-500">{t("transportWorkspace.communicationVariables")}</span></Field></>;
  }
  function renderCommunications() {
    const internalSelected = communicationDraft.departmentIds.length || communicationDraft.roles.length;
    const directory = communicationDirectory.filter(item => availableTargetTypes.includes(item.customerType));
    const mayPublish = canCommunicate;
    return <div className="space-y-5">
      {communicationError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-200">{communicationError}</p>}
      {mayPublish && <Card title={t("transportWorkspace.newNotice")} description={t("transportWorkspace.noticeDescription")}>
        <form onSubmit={sendCommunication} className="space-y-4">
          <Field label="Canal"><select value={communicationDraft.channel} onChange={event => setCommunicationDraft(current => ({...current, channel:event.target.value, departmentIds:[], roles:[], targetTypes:[], targetTenantIds:[]}))}><option value="internal">{t("transportWorkspace.internal")}</option><option value="regional">{t("transportWorkspace.regional")}</option></select></Field>
          <Field label={t("transportWorkspace.messageTitle")}><input required minLength={3} maxLength={140} value={communicationDraft.title} onChange={event => setCommunicationDraft(current => ({...current,title:event.target.value}))}/></Field>
          <Field label="Comunicado"><textarea required minLength={3} maxLength={6000} rows="5" value={communicationDraft.body} onChange={event => setCommunicationDraft(current => ({...current,body:event.target.value}))}/></Field>
          {communicationDraft.channel === "internal" ? <div className="grid gap-4 md:grid-cols-2">
            <fieldset className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><legend className="px-1 text-sm font-semibold">{t("transportWorkspace.departmentsFilter")}</legend>
              {rows.departments.length ? rows.departments.map(item => <label key={item.id} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" className="w-auto" checked={communicationDraft.departmentIds.includes(item.id)} onChange={event => toggleCommunicationValue("departmentIds",item.id,event.target.checked)}/>{item.acronym ? item.acronym+" · " : ""}{item.name}</label>) : <p className="text-xs text-slate-500">{t("transportWorkspace.addDepartments")}</p>}
            </fieldset>
            <fieldset className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><legend className="px-1 text-sm font-semibold">{t("transportWorkspace.functionLabel")}</legend>
              {employeeRoles.map(([role,label]) => <label key={role} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" className="w-auto" checked={communicationDraft.roles.includes(role)} onChange={event => toggleCommunicationValue("roles",role,event.target.checked)}/>{label}</label>)}
            </fieldset>
            <p className="text-xs text-slate-500 md:col-span-2">{internalSelected ? t("transportWorkspace.noticeDetails") : t("transportWorkspace.noticeEveryone")}</p>
          </div> : <div className="space-y-3">
            <fieldset className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><legend className="px-1 text-sm font-semibold">{t("transportWorkspace.recipientCategories")}</legend>
              {availableTargetTypes.map(type => <label key={type} className="mr-4 inline-flex items-center gap-2 py-1 text-sm"><input type="checkbox" className="w-auto" checked={communicationDraft.targetTypes.includes(type)} onChange={event => toggleCommunicationValue("targetTypes",type,event.target.checked)}/>{t(`transportWorkspace.values.${type}`, { defaultValue: type })}</label>)}
            </fieldset>
            <fieldset className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><legend className="px-1 text-sm font-semibold">{t("transportWorkspace.specificOrganizations")}</legend>
              {directory.length ? <div className="grid gap-1 sm:grid-cols-2">{directory.map(item => <label key={item.id} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" className="w-auto" checked={communicationDraft.targetTenantIds.includes(item.id)} onChange={event => toggleCommunicationValue("targetTenantIds",item.id,event.target.checked)}/>{item.name} <span className="text-xs text-slate-500">· {t(`transportWorkspace.${item.customerType}`)}</span></label>)}</div> : <p className="text-xs text-slate-500">{t("transportWorkspace.noRegionalOrganizations")}</p>}
            </fieldset>
            <p className="text-xs text-slate-500">{t("transportWorkspace.targetHelp")}</p>
          </div>}
          <Button disabled={communicationBusy}>{communicationBusy ? "Publicando…" : "Publicar comunicado"}</Button>
        </form>
      </Card>}
      <Card title={t("transportWorkspace.communicationsTitle")}>
        <p className="mb-4 text-sm text-slate-500 dark:text-slate-300">{t("transportWorkspace.communicationHelp")}</p>
        {communications.length ? <div className="space-y-3">{communications.map(item => <article key={item.channel+":"+item.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <div className="flex flex-wrap items-center justify-between gap-2"><strong>{item.title}</strong><span className="rounded-full bg-cyan-50 px-2 py-1 text-xs text-cyan-800 dark:bg-cyan-950/50 dark:text-cyan-200">{item.channel === "regional" ? t("transportWorkspace.regional") : t("transportWorkspace.internal")}</span></div>
          <p className="mt-1 text-xs text-slate-500">{item.senderOrganization || tenantName}{item.senderName ? " · "+item.senderName : ""}{item.channel === "regional" && item.targetTypes?.length ? " · Para: "+item.targetTypes.map(type=>t(`transportWorkspace.values.${type}`, { defaultValue: type })).join(", ") : ""}{item.createdAt ? " · "+new Date(item.createdAt).toLocaleString(locale) : ""}</p>
          <p className="mt-3 whitespace-pre-wrap text-sm">{item.body}</p>
        </article>)}</div> : <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-700">{t("transportWorkspace.noMessages")}</p>}
      </Card>
    </div>;
  }

  if (!visibleKinds.length && !hasCommunicationModule && !specialKinds.length) return <main className="rounded-xl border border-slate-200 p-5 text-sm text-slate-500 dark:border-slate-700">{t("transportWorkspace.noModules")}</main>;

  return <main className="space-y-5">
    <header><p className="text-xs font-semibold uppercase tracking-wide text-brand">{t("transportWorkspace.title", { name: tenantName })}</p><h1 className="text-3xl font-bold">{t("transportWorkspace.subtitle")}</h1><p className="mt-2 text-sm text-slate-500 dark:text-slate-300">{t("transportWorkspace.description")}</p></header>
    <nav className="flex flex-wrap gap-2">{visibleKinds.map(kind => <Button key={kind} secondary={section !== kind} onClick={() => setSection(kind)}>{kind === "vehicles" && enabledTransportModules.has("maintenance") && !enabledTransportModules.has("transport_fleet") ? t("transportWorkspace.sections.maintenance") : LABELS[kind]}</Button>)}{specialKinds.map(k=><Button key={k} secondary={section!==k} onClick={()=>setSection(k)}>{k==="video"?"Videomonitoramento":"Jurídico"}</Button>)}{hasCommunicationModule && <Button secondary={section !== "communications"} onClick={() => setSection("communications")}>{t("transportWorkspace.sections.communications")}</Button>}</nav>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-200">{error}</p>}
    {message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200">{message}</p>}
    {specialKinds.includes(section)?<TransportOperationalWorkspace key={tenantId+":"+section} api={transportManagementApi} tenantId={tenantId} kind={section} member={member} manager={section!=="video"||videoManage}/>:section === "communications" ? renderCommunications() : <>
    {section === "shifts" && enabledTransportModules.has("transport_scheduling") && can("transport.shifts") && !selfServiceRole && !readOnlyShiftRole && <TransportScaleWorkspace canConfigure={enabledTransportModules.has("transport_traffic_admin")&&can("transport.admin")} key={tenantId} api={transportManagementApi} tenantId={tenantId} days={rows.dayTypes} employees={rows.employees} employeeCursor={employeeCursor} loadEmployees={()=>loadEmployees(true)} employeeLoading={employeeLoading}/>}
    {section === "lines" && canUseKind("lines") && <TransportPontualCatalog key={tenantId} api={transportManagementApi} tenantId={tenantId}/>}
    {section === "operations" && <TransportOperationalWorkspace key={tenantId+":traffic"} api={transportManagementApi} tenantId={tenantId} kind="traffic" member={member} vehicles={rows.vehicles} employees={rows.employees}/>}
    {section === "settings" && canUseKind("settings") && <OperationalConfiguration api={transportManagementApi} tenantId={tenantId} onSaved={refreshOperConfig}/>}
    {section === "settings" && canUseKind("settings") && <TransportWorkRules key={tenantId} api={transportManagementApi} tenantId={tenantId}/>}
    {section === "employees" && canUseKind("employees") && <TransportEmployeeImporter key={tenantId} api={transportManagementApi} tenantId={tenantId} onImported={refresh}/>}
    {["employees","shifts","attendance"].includes(section) && !selfServiceRole && <Card title="Consultar colaboradores por nome ou matrícula" defaultOpen={section==="employees"}>
      <div className="flex flex-wrap items-end gap-2"><div className="min-w-48 flex-1"><Field label="Nome ou matrícula"><input type="search" value={employeeSearch} onChange={e=>{setEmployeeSearch(e.target.value);setEmployeePage(0);}} placeholder="Pesquisar…"/></Field></div>
        {employeeCursor && <><Button type="button" secondary disabled={employeeLoading||busy} onClick={()=>loadEmployees()}>Carregar mais</Button><Button type="button" secondary disabled={employeeLoading||busy} onClick={()=>loadEmployees(true)}>Carregar todos</Button></>}
      </div><p className="mt-2 text-xs text-slate-500">{rows.employees.length} colaboradores carregados · {filteredEmployees.length} encontrados{employeeCursor ? " · carregue o restante para pesquisar em toda a empresa" : ""}{section!=="employees" && filteredEmployees.length>100 ? " · filtre para localizar a matrícula desejada" : ""}</p>
    </Card>}

    {!(member?.role==="inspector"&&section==="operations") && !(selfServiceRole && section === "shifts") && !(readOnlyShiftRole && section === "shifts") && <Card defaultOpen={Boolean(editingId)} title={section === "shifts" ? (editingId ? "Editar escala diária individual" : "Cadastro individual da escala diária") : editingId ? "Editar " + LABELS[section].toLowerCase() : "Novo cadastro · " + LABELS[section].toLowerCase()}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        {renderForm()}
        <div className="sm:col-span-2 flex gap-2"><Button disabled={busy||(section==="vehicles"&&operConfig.validation?.prefix==="required"&&!classifyPrefix(draft.prefix,operConfig).valid)}>{busy ? t("transportWorkspace.saving") : editingId ? t("transportWorkspace.saveChanges") : t("transportWorkspace.saveRecord")}</Button>{editingId && <Button type="button" secondary onClick={() => { setDraft(empty[section]); setEditingId(""); }}>{t("transportWorkspace.cancelEdit")}</Button>}</div>
      </form>
    </Card>}
    {section === "shifts" && (selfServiceRole || readOnlyShiftRole) && <p className="rounded-xl border border-sky-400/40 bg-sky-50 p-4 text-sm text-sky-900 dark:bg-sky-950/30 dark:text-sky-100">{selfServiceRole ? t("transportWorkspace.driverShiftHelp") : t("transportWorkspace.readOnlyShiftHelp")}</p>}
    <Card title={LABELS[section]}>
      {selected.length === 0 && <p className="mb-3 text-sm text-slate-500">{t("transportWorkspace.empty")}</p>}
      <Records rows={selected} emptyText={t("transportWorkspace.noRecordsFound")} onEdit={edit} onDelete={remove} onReuse={section === "lines" ? reuse : null} onWhatsApp={section === "shifts" && can("transport.operations") ? contact : null} canWhatsApp={section === "shifts" && can("transport.operations") ? reminderDue : null} canEdit={!(member?.role==="inspector"&&section==="operations")&&!(selfServiceRole || (readOnlyShiftRole && section === "shifts") || (selfServiceRole && section === "attendance"))} canDelete={!(member?.role==="inspector"&&section==="operations")&&!(selfServiceRole || (readOnlyShiftRole && section === "shifts"))}/>
      {section === "employees" && filteredEmployees.length > 50 && <div className="mt-3 flex items-center justify-between gap-2"><Button secondary type="button" disabled={employeePage===0} onClick={()=>setEmployeePage(page=>page-1)}>Anterior</Button><span className="text-sm">{employeePage+1} / {Math.ceil(filteredEmployees.length/50)}</span><Button secondary type="button" disabled={(employeePage+1)*50>=filteredEmployees.length} onClick={()=>setEmployeePage(page=>page+1)}>Próxima</Button></div>}
    </Card>
    {section === "lines" && sharedLines.length > 0 && <Card title={t("transportWorkspace.publishedByAuthorities")}><p className="mb-3 text-sm text-slate-500">{t("transportWorkspace.regionalScheduleHelp")}</p><Records rows={sharedLines} emptyText="" onEdit={() => {}} onDelete={() => {}} onReuse={importShared} canEdit={false} canDelete={false} /></Card>}
    {section === "operations" && <p className="rounded-xl border border-amber-400/40 bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">{t("transportWorkspace.maintenanceNotice", { garage: rows.settings[0]?.dispatcherReminderMinutes ?? 15, terminal: rows.settings[0]?.terminalReminderMinutes ?? 10 })}</p>}
    </>}
  </main>;
}

