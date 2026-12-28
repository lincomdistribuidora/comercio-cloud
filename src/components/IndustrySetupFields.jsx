import { CollapsibleSection } from "./CollapsibleSection";
import { Building2, Layers3, Globe, Instagram, Truck } from "lucide-react";
import { quoteSelectionForModules, calculateQuote } from "../domain/quoteCatalog";
import { INDUSTRIES, modulesAvailableForIndustries, reconcileIndustryModules, transportModulesForCustomerType, websiteSuggestions } from "../domain/industryCatalog";

/** Seleção múltipla de segmentos e módulos; recursos futuros permanecem bloqueados. */
export function IndustrySetupFields({ industries, onIndustriesChange, modules, onModulesChange, businessName = "", showSitePreview = true, showInstagramGuidance = true, transportProfile = {}, onTransportProfileChange = () => {}, lockTransportType = false, lockTransportSegment = false }) {
  function toggleIndustry(id, checked) {
    const next = checked
      ? id === "public_transport" ? [id] : [...industries.filter((item) => item !== "public_transport"), id]
      : industries.filter((item) => item !== id);
    onIndustriesChange(next);
    onModulesChange(reconcileIndustryModules(industries, next, modules, transportProfile.customerType));
  }
  function toggleModule(id, checked) {
    const next = new Set(modules);
    if (checked) { next.add(id); if (id === "purchases") next.add("stock"); }
    else { next.delete(id); if (id === "stock") next.delete("purchases"); }
    onModulesChange([...next]);
  }
  const estimate = calculateQuote(quoteSelectionForModules(modules));
  const suggestions = websiteSuggestions(businessName, industries);
  const transportModuleIds = new Set(["recruitment", "quality", "suppliers", "finance", "cash_sessions", "expenses", "communication", "website", "transport_planning", "transport_scheduling", "transport_workpoints", "transport_traffic_ops", "transport_traffic_admin", "transport_staff", "transport_fleet", "maintenance", "transport_communications", "transport_inspector_portal", "transport_driver_portal", "transport_collector_portal", "transport_video", "transport_legal"]);
  const availableModules = modulesAvailableForIndustries(industries).filter((item) =>
    !industries.includes("public_transport") || (transportModuleIds.has(item.id) && (item.id !== "maintenance" || transportProfile.customerType === "operator"))
  );
  const isBarbershop = industries.includes("barbershop");
  const isPublicTransport = industries.includes("public_transport");
  const isEs = (profile) => String(profile.country ?? "").trim().toLocaleLowerCase("pt-BR") === "brasil"
    && String(profile.state ?? "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR") === "espirito santo";
  const updateTransportProfile = (patch) => {
    const next = { country: "Brasil", state: "Espírito Santo", city: "", customerType: "", organizationName: "", ...transportProfile, ...patch };
    const previousType = transportProfile.customerType;
    if (patch.country !== undefined && next.country !== "Brasil" && next.state === "Espírito Santo") next.state = "";
    if (patch.customerType && patch.customerType !== previousType) {
      onModulesChange(transportModulesForCustomerType(patch.customerType));
    }
    onTransportProfileChange(next);
  };
  const barbershopModuleIds = new Set(["services", "loyalty"]);
  const barbershopModules = isBarbershop
    ? availableModules.filter((item) => barbershopModuleIds.has(item.id)).sort((a, b) => ["services", "loyalty"].indexOf(a.id) - ["services", "loyalty"].indexOf(b.id))
    : [];
  const otherModules = availableModules.filter((item) => !barbershopModuleIds.has(item.id));
  function renderModule(item) {
    return <label key={item.id} className={`flex items-start gap-3 rounded-xl border p-3 text-sm ${item.active ? "border-slate-200 dark:border-slate-700" : "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900/50"}`}>
      <input className="mt-0.5 w-auto" type="checkbox" checked={item.active && modules.includes(item.id)} disabled={!item.active} onChange={(e) => toggleModule(item.id, e.target.checked)} />
      <span className="flex-1">{item.label}{item.id === "purchases" && <span className="mt-1 block text-xs opacity-75">Requer Estoque. Registra entradas e compras.</span>}{item.id === "cash_sessions" && <span className="mt-1 block text-xs opacity-75">Controle de abertura, conferência e fechamento; independente do Financeiro.</span>}{item.id === "quality" && <span className="mt-1 block text-xs">Opcional · ative somente se sua organização precisar</span>}{!item.active && <span className="mt-1 block text-xs">Em desenvolvimento — ainda não disponível</span>}</span>
    </label>;
  }
  return (
    <div className="space-y-5">
      <CollapsibleSection title="Segmentos da empresa" icon={Building2} status={industries.length ? "complete" : "required"} description={industries.length ? industries.length + " selecionado(s)" : "Selecione pelo menos um segmento"} defaultOpen={!industries.length}>
        <p className="mt-1 mb-3 text-sm text-slate-500 dark:text-slate-300">Selecione mais de um, se necessário. Segmentos em desenvolvimento ficam bloqueados.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {INDUSTRIES.filter(item=>item.active || industries.includes(item.id)).map((item) => <label key={item.id} className={`flex items-center gap-3 rounded-xl border p-3 text-sm ${item.active ? "cursor-pointer border-slate-200 dark:border-slate-700" : "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900/50"}`}>
            <input className="w-auto" type="checkbox" checked={industries.includes(item.id)} disabled={!item.active || (lockTransportSegment && (item.id === "public_transport" || isPublicTransport))} onChange={(e) => toggleIndustry(item.id, e.target.checked)} />
            <span className="flex-1">{item.label}</span>{!item.active && <span className="text-xs">Em breve</span>}
          </label>)}
        </div>
        <details className="mt-3 text-xs opacity-75"><summary className="cursor-pointer">Segmentos em desenvolvimento</summary><p className="mt-2">{INDUSTRIES.filter(item=>!item.active).map(item=>item.label).join(" · ")}</p></details>
      </CollapsibleSection>
      {isPublicTransport && <CollapsibleSection title="Perfil do cliente de transporte coletivo" icon={Truck} status={transportProfile.customerType ? "complete" : "required"} defaultOpen>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">O cadastro passa por aprovação da administração da Órbita antes de liberar os módulos. País, estado e cidade são opcionais; Brasil e Espírito Santo começam selecionados para facilitar o teste do Transcol.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium">Tipo de cliente
            <select required disabled={lockTransportType} value={transportProfile.customerType || ""} onChange={event => updateTransportProfile({ customerType: event.target.value })}>
              <option value="">Selecione</option><option value="authority">{isEs({ country: transportProfile.country ?? "Brasil", state: transportProfile.state ?? "Espírito Santo" }) ? "Órgão Gestor (CETURB)" : "Órgão Gestor"}</option><option value="union">{isEs({ country: transportProfile.country ?? "Brasil", state: transportProfile.state ?? "Espírito Santo" }) ? "Sindicato (GVBUS)" : "Sindicato"}</option><option value="operator">Empresa de ônibus</option>
            </select>
          </label>
          <label className="block text-sm font-medium">País (opcional)<input value={transportProfile.country ?? "Brasil"} onChange={event => updateTransportProfile({ country: event.target.value })} placeholder="Brasil" maxLength={80}/></label>
          <label className="block text-sm font-medium">Estado (opcional)<input value={transportProfile.state ?? "Espírito Santo"} onChange={event => updateTransportProfile({ state: event.target.value })} placeholder="Espírito Santo" maxLength={80}/></label>
          <label className="block text-sm font-medium">Cidade (opcional)<input value={transportProfile.city || ""} onChange={event => updateTransportProfile({ city: event.target.value })} placeholder="Vitória" maxLength={100}/></label>
          <p className="sm:col-span-2 text-sm text-slate-600 dark:text-slate-300">Nome da organização: <strong>{businessName.trim() || "Digite o nome no campo acima"}</strong>. Para alterar, edite o nome da empresa; não é necessário preenchê-lo novamente.</p>
        </div>
      </CollapsibleSection>}
      {industries.length > 0 && <CollapsibleSection title="Módulos e menus operacionais" icon={Layers3} status={modules.some(id=>id!=="transport") ? "complete" : "required"} description={modules.filter(id=>id!=="transport").length + " ativos · " + estimate.pageCount + " páginas estimadas"} defaultOpen>
        <p className="mt-1 mb-3 text-sm text-slate-500 dark:text-slate-300">{isPublicTransport ? "Selecione separadamente os módulos do transporte que esta organização utilizará. Os portais de fiscal, motorista e cobrador podem ser liberados por perfil e atribuídos aos usuários depois. O acesso será liberado após a aprovação da Órbita." : "A seleção de segmentos recomenda módulos. Você pode ajustar os que já estão disponíveis."}</p>
        {isBarbershop && <div className="mb-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
          <p>Escolha os recursos da barbearia conforme sua forma de trabalhar. Serviços e Cartão de fidelidade são independentes: você pode ativar um, os dois ou nenhum.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">{barbershopModules.map(renderModule)}</div>
        </div>}
        <div className="grid gap-2 sm:grid-cols-2">{otherModules.map(renderModule)}</div>
        <p className="mt-3 text-xs opacity-75">Desativar um módulo retira seu menu e não exclui os registros. Empresas, perfil, configurações, aparência, backup e suporte são recursos de administração.</p><p className="mt-3 text-sm text-slate-500">{estimate.pageCount} páginas · {estimate.itemCount} componentes estimados no catálogo de orçamento.</p>
      </CollapsibleSection>}
      {showSitePreview && modules.includes("website") && <CollapsibleSection title="Sugestões para o site e WhatsApp" icon={Globe} status="optional">
        <p className="mt-1 text-sm text-cyan-900/80 dark:text-cyan-100/80">O Orbit prepara textos iniciais para você revisar antes de publicar.</p>
        <div className="mt-3 space-y-3 text-sm">
          <div><b>Chamada principal</b><p>{suggestions.headline}</p></div>
          <div><b>Sobre a loja</b><p>{suggestions.description}</p></div>
          <div><b>Mensagem inicial do WhatsApp</b><p>{suggestions.message}</p></div>
        </div>
      </CollapsibleSection>}
      {showInstagramGuidance && modules.includes("website") && <CollapsibleSection title="Conexão com Instagram" icon={Instagram} status="optional">
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">A integração exige uma conta profissional Business ou Creator vinculada a uma Página do Facebook e as permissões concedidas pela Meta. Contas pessoais não são compatíveis. Você poderá conectar depois nas configurações do site.</p>
      </CollapsibleSection>}
    </div>
  );
}
