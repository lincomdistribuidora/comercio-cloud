import {levels} from "./transportValidation.js";
export const OPERATORS=[
 ["Praia Sol","12","Atlântico Sul"],["Vereda","13","Atlântico Sul"],["Serramar","14","Atlântico Sul"],["Serrana","15","Atlântico Sul"],["Santa Paula","16","Atlântico Sul"],
 ["Santa Zita","21","Sudowest"],["Nova Transporte","22","Sudowest"],["Grande Vitória","23","Sudowest"],["Unimar","24","Sudowest"],["Satélite","25","Sudowest"]
].map(([name,prefix,consortium])=>({name,prefix,consortium}));
export const OPERATION_CHECKS=[["prefix","Prefixo conforme empresa e comprimento","warn"],["table","Tabela/escala de referência","warn"],["driver","Matrícula do motorista na soltura/recolhimento","warn"],["collector","Matrícula do cobrador na soltura/recolhimento","off"],["location","Local do evento","warn"],["releaseInspection","Vistoria na soltura","off"],["returnInspection","Vistoria no recolhimento","off"],["releaseCounter","Leitura da catraca na soltura","off"],["returnCounter","Leitura da catraca no recolhimento","off"],["cash","Valor conferido na arrecadação","warn"],["inspectionResult","Resultado da fiscalização","required"],["videoPrefix","Prefixo da solicitação de imagem conforme padrão","warn"],["videoDescription","Descrição da solicitação de imagem","warn"],["videoEvidence","Referência interna quando imagem localizada","warn"],["videoResolution","Resultado escrito na finalização","warn"],["legalDeadline","Prazo informado do caso jurídico","warn"],["legalResponsible","Responsável jurídico","warn"],["legalNextAction","Próxima providência jurídica","warn"]];
export const OPER_EVENTS=[["release","Soltura"],["return","Recolhimento"],["inspection","Fiscalização / vistoria"],["cash","Conferência de arrecadação"],["incident","Ocorrência"]];
export const VIDEO_STATUS=[["pending","Pendente"],["review","Em análise"],["completed","Finalizada"],["cancelled","Cancelada"]];
export const LEGAL_STATUS=[["open","Aberto"],["review","Em acompanhamento"],["closed","Encerrado"],["cancelled","Cancelado"]];
export const DEFAULT_OPER_CONFIG={authority:"CETURB",association:"GVBUS",operators:OPERATORS,ownPrefix:"",busLength:5,vanLength:4,validation:levels(null,OPERATION_CHECKS),videoReasons:["Ocorrência operacional","Acidente","Solicitação interna","Fiscalização","Outro"],legalCategories:["Trabalhista","Cível","Administrativo","Outro"]};
const txt=(v,max=160,required=false)=>{if(v==null)v="";if(typeof v!=="string"||v.length>max||/\p{Cc}/u.test(v.replace(/\n/g,""))||required&&!v.trim())throw Error("Preencha os campos obrigatórios com valores válidos.");return v.trim();};
const enumValue=(v,values,label)=>{if(!values.some(x=>Array.isArray(x)?x[0]===v:x===v))throw Error(label+" inválido.");return v;};
const integer=(v,min,max,optional=true)=>{if(optional&&(v==null||v===""))return null;if(!Number.isSafeInteger(v)||v<min||v>max)throw Error("Número inválido.");return v;};
function date(v,required=true){const s=txt(v,10,required);if(!s)return "";const d=new Date(s+"T00:00:00Z");if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(+d)||d.toISOString().slice(0,10)!==s)throw Error("Data inválida.");return s;}
function time(v){const s=txt(v,5,true);if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s))throw Error("Horário inválido.");return s;}
function dateTime(v){const s=txt(v,16,true);if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s))throw Error("Data/hora inválida.");date(s.slice(0,10));time(s.slice(11));return s;}
function catalog(v){if(!Array.isArray(v)||v.length>100)throw Error("Catálogo inválido.");const a=v.map(x=>txt(x,120,true));if(new Set(a).size!==a.length)throw Error("Itens duplicados.");return a;}
export function prepareOperationalConfig(raw){
 if(!raw||!Array.isArray(raw.operators)||raw.operators.length>100)throw Error("Cadastro de empresas inválido.");
 const operators=raw.operators.map(x=>({name:txt(x.name,120,true),prefix:txt(x.prefix,10,true),consortium:txt(x.consortium,120)}));
 if(operators.some(x=>!/^\d+$/.test(x.prefix))||new Set(operators.map(x=>x.prefix)).size!==operators.length)throw Error("Prefixos de empresa devem ser numéricos e únicos.");
 const ownPrefix=txt(raw.ownPrefix,10);if(ownPrefix&&!operators.some(x=>x.prefix===ownPrefix))throw Error("Selecione empresa cadastrada.");
 const busLength=integer(raw.busLength,1,15,false),vanLength=integer(raw.vanLength,1,15,false);if(busLength===vanLength)throw Error("Use comprimentos distintos para ônibus e van.");
 return {authority:txt(raw.authority,120),association:txt(raw.association,120),operators,ownPrefix,busLength,vanLength,validation:levels(raw.validation,OPERATION_CHECKS),videoReasons:catalog(raw.videoReasons),legalCategories:catalog(raw.legalCategories)};
}
export function classifyPrefix(prefix,config=DEFAULT_OPER_CONFIG){
 const value=String(prefix||"").trim();const candidates=(config.operators||[]).filter(x=>value.startsWith(x.prefix)).sort((a,b)=>b.prefix.length-a.prefix.length);
 const operator=candidates[0]||null;const type=value.length===config.busLength?"Ônibus / frota convencional":value.length===config.vanLength?"Van / Mão na Roda":"Não identificado";
 const valid=/^\d+$/.test(value)&&!!operator&&(!config.ownPrefix||operator.prefix===config.ownPrefix)&&type!=="Não identificado";
 return {operator,type,valid};
}
export function operationIssues(record,config=DEFAULT_OPER_CONFIG){
 const v=levels(config.validation,OPERATION_CHECKS),out=[];const add=(key,field,message,invalid)=>{if(invalid&&v[key]!=="off")out.push({key,field,message,level:v[key]});};
 const trip=["release","return"].includes(record.kind);
 add("prefix","prefix","Prefixo não corresponde ao padrão de frota configurado.",!classifyPrefix(record.prefix,config).valid);
 add("table","tableCode","Informe tabela/escala de referência.",trip&&!record.tableCode);
 add("driver","driverCode","Informe a matrícula do motorista.",trip&&!record.driverCode);
 add("collector","collectorCode","Informe a matrícula do cobrador.",trip&&!record.collectorCode);
 add("location","location","Informe o local.",!record.location);
 add("releaseInspection","inspection","Informe a vistoria na soltura.",record.kind==="release"&&(!record.inspection||record.inspection==="not_applicable"));
 add("returnInspection","inspection","Informe a vistoria no recolhimento.",record.kind==="return"&&(!record.inspection||record.inspection==="not_applicable"));
 add("inspectionResult","inspection","Informe o resultado da fiscalização.",record.kind==="inspection"&&!record.inspection);
 add("releaseCounter","counter","Informe a leitura da catraca na soltura.",record.kind==="release"&&(record.counter==null||record.counter===""));
 add("returnCounter","counter","Informe a leitura da catraca no recolhimento.",record.kind==="return"&&(record.counter==null||record.counter===""));
 add("cash","cashCents","Informe o valor conferido (zero é válido).",record.kind==="cash"&&(record.cashCents==null||record.cashCents===""));
 return out;
}
export function prepareOperation(raw){
 const kind=enumValue(raw.kind,OPER_EVENTS,"Evento");
 return {kind,serviceDate:date(raw.serviceDate),time:time(raw.time),prefix:txt(raw.prefix,40,true),tableCode:txt(raw.tableCode,80),driverCode:txt(raw.driverCode,80),collectorCode:txt(raw.collectorCode,80),location:txt(raw.location,160),inspection:enumValue(raw.inspection||"",["","ok","issue","not_applicable"],"Vistoria"),counter:integer(raw.counter,0,1e9),cashCents:kind==="cash"?integer(raw.cashCents,0,1e10):null,channel:kind==="cash"?enumValue(raw.channel||"other",["onboard","terminal","other"],"Canal"):"",notes:txt(raw.notes,2000)};
}
export function prepareVideo(raw,config,old,manager){
 const from=dateTime(raw.from),to=dateTime(raw.to);if(to<=from)throw Error("Fim deve ser posterior ao início.");
 const reason=txt(raw.reason,120,true);if(!config.videoReasons.includes(reason)&&reason!==old?.reason)throw Error("Selecione um motivo cadastrado.");
 const status=manager?enumValue(raw.status,VIDEO_STATUS,"Situação"):"pending",image=manager?enumValue(raw.image||"unknown",["unknown","yes","no"],"Resultado"):"unknown";
 if(status==="completed"&&image==="unknown")throw Error("Informe se as imagens foram localizadas.");
 return {from,to,prefix:txt(raw.prefix,40,true),reason,requester:txt(raw.requester,160,true),description:txt(raw.description,3000),status,image,evidenceRef:manager?txt(raw.evidenceRef,300):"",resolution:manager?txt(raw.resolution,3000):""};
}
export function prepareLegal(raw,config,old){
 const category=txt(raw.category,120,true);if(!config.legalCategories.includes(category)&&category!==old?.category)throw Error("Selecione uma categoria cadastrada.");
 return {reference:txt(raw.reference,120,true),title:txt(raw.title,160,true),category,status:enumValue(raw.status,LEGAL_STATUS,"Situação"),opened:date(raw.opened),deadline:date(raw.deadline,false),responsible:txt(raw.responsible,160),relatedVideo:txt(raw.relatedVideo,128),description:txt(raw.description,4000),nextAction:txt(raw.nextAction,2000)};
}
export function requestedMinutes(row){return Math.max(0,(Date.parse(row.to+"Z")-Date.parse(row.from+"Z"))/60000);}

export function caseIssues(kind,record,config=DEFAULT_OPER_CONFIG){
 const v=levels(config.validation,OPERATION_CHECKS),out=[];const add=(key,field,message,invalid)=>{if(invalid&&v[key]!=="off")out.push({key,field,message,level:v[key]});};
 if(kind==="video"){
  add("videoPrefix","prefix","Prefixo não corresponde ao padrão configurado.",!classifyPrefix(record.prefix,config).valid);
  add("videoDescription","description","Informe a descrição da solicitação.",!record.description);
  add("videoEvidence","evidenceRef","Informe a referência interna da evidência localizada.",record.status==="completed"&&record.image==="yes"&&!record.evidenceRef);
  add("videoResolution","resolution","Informe o resultado da solicitação.",record.status==="completed"&&!record.resolution);
 }else if(kind==="legal"&&["open","review"].includes(record.status)){
  add("legalDeadline","deadline","Informe o prazo, se aplicável.",!record.deadline);
  add("legalResponsible","responsible","Informe o responsável.",!record.responsible);
  add("legalNextAction","nextAction","Informe a próxima providência.",!record.nextAction);
 }
 return out;
}
