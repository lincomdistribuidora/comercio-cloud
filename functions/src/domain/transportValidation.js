// Regras operacionais configuráveis. Validação compartilhada entre navegador e servidor.
export const LEVELS=[["off","Não validar"],["warn","Alertar (amarelo)"],["required","Obrigatório (vermelho)"]];
export const SCALE_CHECKS=[
 ["dutyRange","Faixa de numeração da jornada","warn"],["tableRange","Faixa de numeração da tabela","off"],
 ["dutyParity","Paridade × início da jornada normal","warn"],["tableParity","Paridade × primeira partida da tabela","warn"],
 ["tableOso","OSO da tabela","warn"],["vehiclePrefix","Prefixo padrão","off"],["movementEnd","Horário final dos movimentos","warn"],
 ["movementOverlap","Sobreposição de movimentos","warn"],["movementKm","KM dos movimentos","off"],["employee","Colaborador na jornada","warn"],
 ["dutyTable","Tabela vinculada em cada pegada","warn"],["dutyGroup","Grupo da jornada","off"],
 ["dutyExcess","Jornada acima da referência","warn"],["extraGap","Intervalo de carro extra fora do limite","warn"],
 ["extraSuffix","Sufixos das duas pegadas","warn"]
];
export function levels(raw,defs){return Object.fromEntries(defs.map(([key,,fallback])=>[key,LEVELS.some(([v])=>v===raw?.[key])?raw[key]:fallback]));}
export function scaleRange(config,dayTypeId,dayTypeCode){
 const explicit=config?.ranges?.find(r=>r.dayTypeId===dayTypeId);if(explicit)return explicit;
 const key=String(dayTypeCode||"").trim().toUpperCase();const range={DU:[100,499],SAB:[500,699],DOM:[800,999]}[key];
 return range?{dayTypeId,from:range[0],to:range[1],morningParity:"odd",turnBoundary:720}:null;
}
const numericCode=v=>/^\d+$/.test(String(v||""))?Number(v):null;
export function expectedTurn(code,range){const n=numericCode(code);if(n===null||!range||!["odd","even"].includes(range.morningParity))return "";return (n%2===1)===(range.morningParity==="odd")?"Manhã":"Tarde";}
export function scaleIssues(kind,record,config,model={},normalMinutes=null){
 if(record.active===false)return [];const policy=levels(config?.validation,SCALE_CHECKS),out=[];
 const add=(key,field,message,invalid)=>{if(invalid&&policy[key]!=="off")out.push({key,field,message,level:policy[key]});};
 const range=scaleRange(config,model.dayTypeId,model.dayTypeCode),isTable=kind==="tables",code=isTable?record.tableCode:record.code;
 if(!isTable&&kind!=="duties")return out;
 const numeric=numericCode(code);const field=isTable?"tableCode":"code";
 add(isTable?"tableRange":"dutyRange",field,"Número fora da faixa "+range?.from+"–"+range?.to+" do tipo de dia.",!!range&&!!code&&(numeric===null||numeric<range.from||numeric>range.to));
 const segments=(isTable?record.movements:record.segments)||[],valid=segments.filter(m=>Number.isInteger(m.startMinute)).slice().sort((a,b)=>a.startMinute-b.startMinute);
 const turn=expectedTurn(code,range),first=valid[0]?.startMinute;
 add(isTable?"tableParity":"dutyParity",field,"Paridade indica "+turn+", mas o início está no outro turno.",!!turn&&first!=null&&first<1440&&(isTable||record.dutyType!=="extra")&&((first<(range?.turnBoundary??720))!==(turn==="Manhã")));
 if(isTable){
  add("tableOso","oso","Informe a OSO.",!record.oso);add("vehiclePrefix","vehiclePrefix","Informe o prefixo padrão.",!record.vehiclePrefix);
  let end=-1;
  valid.forEach(m=>{const i=segments.indexOf(m);add("movementEnd","movements."+i+".end","Informe o horário final do movimento.",m.endMinute==null);add("movementKm","movements."+i+".km","Informe o KM do movimento.",m.km==null);add("movementOverlap","movements."+i+".start","Horário sobrepõe um movimento anterior.",m.startMinute<end);if(m.endMinute!=null)end=Math.max(end,m.endMinute);});
 }else{
  add("employee","employeeCode","Informe o colaborador.",!record.employeeId&&!record.employeeCode&&!record.employeeName);
  add("dutyGroup","groupCode","Informe o grupo de escala.",!record.groupCode);
  segments.forEach((s,i)=>add("dutyTable","segments."+i+".tableId","Vincule a tabela da pegada.",!s.tableId));
  const complete=valid.filter(s=>Number.isInteger(s.endMinute)&&s.endMinute>s.startMinute);
  const target=record.dutyType==="extra"?config?.extra?.targetMinutes:normalMinutes;
  const work=complete.reduce((n,s)=>n+s.endMinute-s.startMinute,0);
  add("dutyExcess","segments","Jornada acima da referência de "+target+" min.",target!=null&&work>target);
  if(record.dutyType==="extra"&&complete.length===2){const gap=complete[1].startMinute-complete[0].endMinute,e=config?.extra||{};
   add("extraGap","segments.1.start","Intervalo de carro extra fora do configurado.",(e.minGapMinutes!=null&&gap<e.minGapMinutes)||(e.maxGapMinutes!=null&&gap>e.maxGapMinutes));
   add("extraSuffix","segments.0.label","Primeira pegada deve ter sufixo "+e.firstSuffix+".",complete[0].label!==e.firstSuffix);
   add("extraSuffix","segments.1.label","Segunda pegada deve ter sufixo "+e.secondSuffix+".",complete[1].label!==e.secondSuffix);
  }
 }
 return out;
}
export function requireIssues(issues){const blocked=issues.filter(i=>i.level==="required");if(blocked.length)throw new Error(blocked.map(i=>i.message).join(" "));return issues;}
