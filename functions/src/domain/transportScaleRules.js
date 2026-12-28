import {levels,SCALE_CHECKS} from "./transportValidation.js";
// Regras compartilhadas entre a tela de planejamento e a callable. Sem dependência de Firebase.
export const MOVEMENT_TYPES=[["service","Viagem programada"],["direct_return","Volta direto"],["garage_return","Recolhe à garagem"],["garage_departure","Saída da garagem"],["reposition","Deslocamento / reposicionamento"],["other","Outro"]];
export const ACCOUNTING_TYPES=[["unclassified","A classificar"],["commercial","Operacional/comercial"],["idle","KM ocioso"],["pleno_voo","Pleno voo"]];
export const TRIP_TYPES=[["unknown","A classificar"],["circular","Circular"],["directional","Trecho ida ou volta"]];
export const WORKER_TYPES=[["regular","Efetivo"],["relief","Folguista"],["vacation_relief","Ferista"],["reserve","Reserva"]];
export const AVAILABILITY_TYPES=[["available","Disponível"],["day_off","Folga"],["vacation","Férias"],["reserve","Reserva"],["leave","Afastamento"]];
export const DEFAULT_SCALE_CONFIG={groups:[],offTypes:[],ranges:[],validation:levels(null,SCALE_CHECKS),extra:{firstSuffix:"A",secondSuffix:"B",targetMinutes:null,minGapMinutes:null,maxGapMinutes:null}};
const ROLE_SET=new Set(["driver","collector","inspector","dispatcher","maintenance","planner","scheduler","monitor","legal","manager","seller"]);
const memberOf=(list,v)=>list.some(([k])=>k===v);
const object=(v,label)=>{if(!v||typeof v!=="object"||Array.isArray(v))throw new Error(label+" inválido.");return v;};
const txt=(value,max,label,required=false)=>{
 if((value===undefined||value===null||value==="")&&!required)return "";
 if(typeof value!=="string"||value.length>max||/\p{Cc}/u.test(value)||(required&&!value.trim()))throw new Error("Informe "+label+" válido.");
 return value.trim();
};
const id=(v,label,required=false)=>{const s=txt(v,128,label,required);if(s&&!/^[A-Za-z0-9_-]{1,128}$/.test(s))throw new Error(label+" inválido.");return s;};
const number=(v,min,max,label,optional=false,integer=false)=>{
 if(optional&&(v===null||v===undefined||v===""))return null;
 if(typeof v!=="number"||!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v)))throw new Error(label+" inválido.");
 return v;
};
const date=(v,label,required=false)=>{
 const s=txt(v,10,label,required);
 if(!s)return "";
 if(!/^\d{4}-\d{2}-\d{2}$/.test(s))throw new Error(label+" inválida.");
 const parsed=new Date(s+"T00:00:00Z");if(!Number.isFinite(+parsed)||parsed.toISOString().slice(0,10)!==s)throw new Error(label+" inválida.");
 return s;
};
export function clockMinute(value){
 const m=/^(?:([0-3]?\d|4[0-7])):([0-5]\d)$/.exec(String(value||"").trim());
 return m?Number(m[1])*60+Number(m[2]):null;
}
export const minuteClock=value=>value===null||value===undefined?"":String(Math.floor(value/60)).padStart(2,"0")+":"+String(value%60).padStart(2,"0");
export const dayMinutes=value=>Math.floor(value/60)+"h"+String(value%60).padStart(2,"0");
export function prepareScaleConfig(raw){
 object(raw,"Configuração");
 function catalog(values,label){
  if(!Array.isArray(values)||values.length>100)throw new Error(label+" inválidos.");
  const result=values.map(v=>({code:txt(v.code,40,"código",true),name:txt(v.name,120,"nome",true)}));
  if(new Set(result.map(v=>v.code)).size!==result.length)throw new Error("Códigos repetidos em "+label+".");
  return result;
 }
 const groups=catalog(raw.groups,"grupos de escala"),offTypes=catalog(raw.offTypes,"tipos de folga");
 if(!Array.isArray(raw.ranges)||raw.ranges.length>100)throw new Error("Faixas de numeração inválidas.");
 const ranges=raw.ranges.map(r=>{
  const from=number(r.from,0,999999,"Número inicial",false,true),to=number(r.to,from,999999,"Número final",false,true);
  const morningParity=["none","odd","even"].includes(r.morningParity)?r.morningParity:"none";
  return {dayTypeId:id(r.dayTypeId,"tipo de dia",true),from,to,morningParity,turnBoundary:number(r.turnBoundary??720,0,1439,"Início da tarde",false,true)};
 });
 if(new Set(ranges.map(r=>r.dayTypeId)).size!==ranges.length)throw new Error("Configure apenas uma faixa por tipo de dia.");
 const e=object(raw.extra,"Regra de carro extra");
 const extra={firstSuffix:txt(e.firstSuffix,10,"sufixo da 1ª pegada",true),secondSuffix:txt(e.secondSuffix,10,"sufixo da 2ª pegada",true),targetMinutes:number(e.targetMinutes,1,1440,"Jornada de carro extra",true,true),minGapMinutes:number(e.minGapMinutes,0,1440,"Intervalo mínimo",true,true),maxGapMinutes:number(e.maxGapMinutes,0,1440,"Intervalo máximo",true,true)};
 if(extra.firstSuffix===extra.secondSuffix||extra.minGapMinutes!==null&&extra.maxGapMinutes!==null&&extra.maxGapMinutes<extra.minGapMinutes)throw new Error("Sufixos e intervalo de carro extra inválidos.");
 return {groups,offTypes,ranges,extra,validation:levels(raw.validation,SCALE_CHECKS)};
}
export function prepareScaleModel(raw){
 object(raw,"Modelo");
 return {name:txt(raw.name,120,"número ou nome do modelo",true),dayTypeId:id(raw.dayTypeId,"tipo de dia",true),validFrom:date(raw.validFrom,"início da vigência"),validTo:date(raw.validTo,"fim da vigência"),notes:txt(raw.notes,1000,"observação"),active:raw.active!==false};
}
export function prepareSource(raw){
 object(raw,"Origem");
 return {company:txt(raw.company,160,"empresa de origem",true),date:date(raw.date,"data do CSV",true),fileName:txt(raw.fileName,240,"arquivo de origem",true)};
}
export function prepareMovement(raw){
 object(raw,"Movimento");
 if(!memberOf(MOVEMENT_TYPES,raw.kind)||!memberOf(ACCOUNTING_TYPES,raw.accounting)||!memberOf(TRIP_TYPES,raw.tripType))throw new Error("Tipo de movimento ou classificação inválidos.");
 const startMinute=number(raw.startMinute,0,2879,"Partida",false,true),endMinute=number(raw.endMinute,0,2879,"Chegada",true,true);
 if(endMinute!==null&&endMinute<startMinute)throw new Error("Chegada anterior à partida. Informe o dia seguinte com horário 24:00 ou superior.");
 const isService=raw.kind==="service";
 return {kind:raw.kind,accounting:raw.accounting,tripType:isService?raw.tripType:"unknown",lineCode:txt(raw.lineCode,80,"linha",isService),itineraryCode:txt(raw.itineraryCode,80,"itinerário",isService),origin:txt(raw.origin,160,"origem"),destination:txt(raw.destination,160,"destino"),startMinute,endMinute,km:number(raw.km,0,10000,"KM",true),notes:txt(raw.notes,500,"observação")};
}
export function tableIdentity(oso,tableCode){return JSON.stringify([oso,tableCode]);}
export function prepareScaleTable(raw,{imported=false}={}){
 object(raw,"Tabela");
 const oso=txt(raw.oso,80,"OSO"),tableCode=txt(raw.tableCode,80,"tabela",!imported&&raw.active!==false);
 if(!Array.isArray(raw.movements)||raw.movements.length>250)throw new Error("Uma tabela comporta até 250 movimentos.");
 const movements=raw.movements.map(prepareMovement).sort((a,b)=>a.startMinute-b.startMinute);
 return {oso,tableCode,identity:tableCode&&(!imported||oso)?tableIdentity(oso,tableCode):"",vehiclePrefix:txt(raw.vehiclePrefix,80,"prefixo"),vehicleType:txt(raw.vehicleType,120,"tipo de veículo"),notes:txt(raw.notes,1000,"observação"),active:raw.active!==false,needsTableReview:!tableCode||!oso,vehicleReview:raw.vehicleReview===true,movements};
}
function worker(raw){
 if(!ROLE_SET.has(raw.role)||!memberOf(WORKER_TYPES,raw.workerType))throw new Error("Função ou categoria de equipe inválida.");
 return {role:raw.role,workerType:raw.workerType,employeeId:id(raw.employeeId,"funcionário"),employeeCode:txt(raw.employeeCode,80,"matrícula"),employeeName:txt(raw.employeeName,160,"nome"),groupCode:txt(raw.groupCode,40,"grupo")};
}
export function prepareScaleDuty(raw){
 object(raw,"Jornada");
 const code=txt(raw.code,80,"número/nome da escala",true),name=txt(raw.name,120,"descrição");
 if(!["normal","extra"].includes(raw.dutyType))throw new Error("Tipo de jornada inválido.");
 if(!Array.isArray(raw.segments)||!raw.segments.length||raw.segments.length>6||raw.dutyType==="extra"&&raw.segments.length!==2)throw new Error("Carro extra exige duas pegadas; jornada normal exige ao menos uma.");
 const segments=raw.segments.map(s=>{
   const startMinute=number(s.startMinute,0,2879,"Início da pegada",false,true),endMinute=number(s.endMinute,1,2879,"Fim da pegada",false,true);
   if(endMinute<=startMinute)throw new Error("O fim da pegada deve ser posterior ao início.");
   return {startMinute,endMinute,tableId:id(s.tableId,"tabela"),label:txt(s.label,40,"identificação da pegada")};
 }).sort((a,b)=>a.startMinute-b.startMinute);
 if(segments.some((s,i)=>i>0&&segments[i-1].endMinute>s.startMinute))throw new Error("As pegadas da mesma jornada não podem se sobrepor.");
 const w=worker(raw);
 return {code,name,codeKey:JSON.stringify([w.role,code]),dutyType:raw.dutyType,...w,segments,tableIds:[...new Set(segments.map(s=>s.tableId).filter(Boolean))],notes:txt(raw.notes,1000,"observação"),active:raw.active!==false};
}
export function prepareScaleStaff(raw){
 object(raw,"Quadro de equipe");
 const w=worker(raw);
 if(!w.employeeId&&!w.employeeCode&&!w.employeeName)throw new Error("Informe um colaborador, matrícula ou nome de referência.");
 if(!memberOf(AVAILABILITY_TYPES,raw.availability))throw new Error("Situação de equipe inválida.");
 const from=date(raw.from,"data inicial"),to=date(raw.to,"data final"),offTypeCode=txt(raw.offTypeCode,40,"tipo de folga");
 if(to&&(!from||to<from))throw new Error("Período de equipe inválido.");
 if(["day_off","vacation","leave"].includes(raw.availability)&&!from)throw new Error("Informe a data inicial da indisponibilidade.");
 return {...w,availability:raw.availability,offTypeCode,from,to,notes:txt(raw.notes,1000,"observação"),active:raw.active!==false};
}
export function dutySummary(duty,config=DEFAULT_SCALE_CONFIG,normalMinutes=null,dayTypeId=""){
 const segments=(duty.segments||[]).filter(s=>Number.isInteger(s.startMinute)&&Number.isInteger(s.endMinute)&&s.endMinute>s.startMinute).slice().sort((a,b)=>a.startMinute-b.startMinute);
 const work=segments.reduce((sum,s)=>sum+s.endMinute-s.startMinute,0);
 const span=segments.length?segments.at(-1).endMinute-segments[0].startMinute:0;
 const gaps=segments.slice(1).map((s,i)=>s.startMinute-segments[i].endMinute);
 const interval=gaps.reduce((sum,g)=>sum+Math.max(0,g),0),extra=duty.dutyType==="extra",target=extra?config.extra?.targetMinutes:normalMinutes;
 const warnings=[];
 if(gaps.some(g=>g<0))warnings.push("Pegadas sobrepostas.");
 if(extra&&segments.length===2){
   const gap=gaps[0];
   if(config.extra?.minGapMinutes!=null&&gap<config.extra.minGapMinutes)warnings.push("Intervalo abaixo do mínimo configurado.");
   if(config.extra?.maxGapMinutes!=null&&gap>config.extra.maxGapMinutes)warnings.push("Intervalo acima do máximo configurado.");
 }
 if(target!=null&&work>target)warnings.push("Trabalho acima da jornada de referência configurada.");
 const range=(config.ranges||[]).find(r=>r.dayTypeId===dayTypeId);
 const numeric=/^\d+$/.test(duty.code)?Number(duty.code):null;
 if(range&&numeric!==null&&(numeric<range.from||numeric>range.to))warnings.push("Número fora da faixa configurada para este tipo de dia.");
 return {work,span,interval,target:target??null,excess:target==null?null:Math.max(0,work-target),warnings};
}
export function movementSummary(movements){
 const totals={total:0,unclassified:0,commercial:0,idle:0,pleno_voo:0,unknownKm:0,overlaps:0,circular:0,directional:0,unknownTripType:0,gapMinutes:0,gapCount:0};
 const sorted=[...movements].sort((a,b)=>a.startMinute-b.startMinute);
 let end=-1,previousEnd=null;
 for(const m of sorted){
   if(m.kind==="service"){if(m.tripType==="circular")totals.circular++;else if(m.tripType==="directional")totals.directional++;else totals.unknownTripType++;}
   if(m.km==null)totals.unknownKm++;else{totals.total+=m.km;totals[m.accounting]+=m.km;}
   if(m.startMinute<end)totals.overlaps++;
   else if(previousEnd!==null&&m.startMinute>previousEnd){totals.gapMinutes+=m.startMinute-previousEnd;totals.gapCount++;}
   if(m.endMinute!=null)end=Math.max(end,m.endMinute);
   previousEnd=m.endMinute??null;
 }
 return totals;
}
export function intervalsOverlap(a,b){return a.some(x=>b.some(y=>x.startMinute<y.endMinute&&y.startMinute<x.endMinute));}
