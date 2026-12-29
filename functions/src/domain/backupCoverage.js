// Contrato compartilhado pelo exportador, leitor de arquivos e testes.
// Não percorre coleções desconhecidas nem dados de outras empresas.
export const BACKUP_SETTINGS = Object.freeze([
  "name","sector","sectors","enabledModules","moduleSelectionVersion","currency","locale","salePolicy",
  "allowNegativeStock","allowAnonymousCardPayments","allowUninvoicedPurchases","loginMethods","location","website",
  "tablesEnabled","logoId","publicSite","productIcons","productCategories","requireVoiceProfile",
  "fontFamily","accessibilityProfile","backgroundColor","accentColor","appearanceThemes","appearanceThemeId","appearanceDefaultMode",
  "accountSlug","storeSlug","cashRegisterRequired","cashPolicyVersion","paymentMethods","stockEntryReasons",
  "salePageSize","saleGroupPageSize","sellerViewAllSales","sellerEditAllSales","transportProfile","barbershop","onboardingComplete",
]);
export function backupSettings(settings = {}) {
  const result = Object.fromEntries(BACKUP_SETTINGS.filter(k=>settings[k]!==undefined).map(k=>[k,settings[k]]));
  return { ...result, salePolicy:result.salePolicy || "automatic",
    loginMethods:result.loginMethods || ["email","phone","username"] };
}
export const EMPLOYEE_ROLES = Object.freeze(["seller","manager","broker","planner","scheduler","monitor","legal","dispatcher","inspector","maintenance","driver","collector"]);
export const backupPaymentMethod = value => typeof value==="string" && /^(cash|pix|credit_card|debit_card|custom-[a-z0-9-]{1,60})$/.test(value);
export const TRANSPORT_BACKUP_KINDS = Object.freeze([
  "lines","lineVersions","departments","vehicleTypes","vehicles","dayTypes","employees","shifts","operations","attendance","settings",
  "pontualItineraries","workRules","scaleModels","scaleConfiguration","operationalConfiguration","operationEvents","videoRequests","legalCases","communications",
]);
export const SPECIALIZED_BACKUP_GROUPS = Object.freeze(["recruitment","transport","quality","communication"]);
const validId = s => typeof s==="string" && s.length>0 && s.length<=1500 && !s.includes("/") && s!=="." && s!=="..";
export function specializedGroupFor(path) {
  if(typeof path!=="string") return null;
  const p=path.split("/");
  if(p.length%2 || !p.every(validId)) return null;
  if(p[0]==="private" && p[1]==="recruitment") {
    if(p.length===2) return "recruitment";
    if(p.length===4 && ["people","settings","attendance","agenda","developmentMetrics"].includes(p[2])) return "recruitment";
    if(p.length===6 && p[2]==="people" && p[4]==="development") return "recruitment";
    if(p.length===6 && p[2]==="jobs" && p[4]==="applications") return "recruitment";
    if(p.length===8 && p[2]==="jobs" && p[4]==="applications" && p[6]==="resume") return "recruitment";
  }
  if(p[0]==="transportRouteGeometries" && p.length===2) return "transport";
  if(p[0]==="transportData" && TRANSPORT_BACKUP_KINDS.includes(p[1]) && p[2]==="records") {
    if(p.length===4) return "transport";
    if(p.length===6 && p[4]==="history") return "transport";
    if(p.length===6 && p[1]==="scaleModels" && ["tables","duties","staff"].includes(p[4])) return "transport";
    if(p.length===8 && p[1]==="scaleModels" && ["tables","duties","staff"].includes(p[4]) && p[6]==="history") return "transport";
  }
  if(p[0]==="quality" && p[1]==="managementSystem" && p.length===2) return "quality";
  if(p[0]==="communicationChannels" && p.length===2) return "communication";
  if(p[0]==="communicationThreads" && p[2]==="messages" && p.length===4) return "communication";
  return null;
}
export function validateSpecializedBackup(groups) {
  if(!Array.isArray(groups) || groups.length!==SPECIALIZED_BACKUP_GROUPS.length) throw Error("Cobertura dos módulos do Firebase incompleta.");
  const seen=new Set(), paths=new Set();
  for(const group of groups) {
    if(!SPECIALIZED_BACKUP_GROUPS.includes(group?.group) || seen.has(group.group) || !Array.isArray(group.records) || group.records.length>20000)
      throw Error("Grupo de backup especializado inválido.");
    seen.add(group.group);
    for(const row of group.records) {
      if(specializedGroupFor(row?.path)!==group.group || paths.has(row.path) || !row.data || typeof row.data!=="object" || Array.isArray(row.data))
        throw Error("Registro de backup especializado inválido.");
      paths.add(row.path);
    }
  }
  return groups;
}
