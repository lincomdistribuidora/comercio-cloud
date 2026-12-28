// Leitor incremental do CSV de programação/realizado do Pontual.
// Nunca mantém o mês inteiro em memória; a segunda leitura seleciona empresa + dia.
const clean = value => String(value || "").normalize("NFD").replace(/\p{M}/gu,"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"");
const aliases = {
  lineCode:["linha"], itineraryCode:["itinerario"], sign:["bandeira"], departurePoint:["pontodepartida"], scheduled:["horarioagendado","horarioprogramado"],
  arrival:["horariodechegadaprogramado"], oso:["oso"], tableCode:["tabela","numero do carro","numerodocarro"], company:["empresa"], vehicleType:["tipodeveiculo"], vehicle:["associacaoveiculo","prefixo"], km:["quilometragemitinerario"],
  annotation:["situacaoanotacao"], actual:["horariorealizado"], finished:["horarioconclusao"], state:["situacaoviagem"], compliance:["statuscumprimento"],
};
const REQUIRED=["lineCode","itineraryCode","scheduled","oso","tableCode"];
const DATE=/^(\d{2})\/(\d{2})\/(\d{4}) ([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/;
export const TRIP_FILE_LIMIT=250*1024*1024;
const UNKNOWN_COMPANY="Empresa não informada";
export function parsePontualDateTime(value){
  const m=DATE.exec(String(value||"").trim());
  if(!m)return null;
  const date=m[3]+"-"+m[2]+"-"+m[1], d=new Date(date+"T00:00:00Z");
  if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==date)return null;
  return {date,minute:Number(m[4])*60+Number(m[5])};
}
function csvRow(text,delimiter){
  const row=[];let value="",quoted=false,atStart=true;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){if(c==='"'){if(text[i+1]==='"'){value+='"';i++;}else quoted=false;}else value+=c;}
    else if(c===delimiter){row.push(value);value="";atStart=true;}
    else if(c==='"'&&atStart){quoted=true;atStart=false;}
    else{value+=c;atStart=false;}
  }
  if(quoted)return null;row.push(value);return row;
}
const valueAt=(row,index)=>index>=0?String(row[index]||"").trim():"";
function number(value){if(!value||!/^\d+(?:[.,]\d+)?$/.test(value))return null;const n=Number(value.replace(",","."));return Number.isFinite(n)?n:null;}
export function createPontualTripReader({onRecord=()=>{}}={}){
  let buffer="",raw="",cols=null,header=[],delimiter=";",lineNo=0,startLine=0,records=0,recovered=0,invalid=0;const invalidSample=[];
  function reject(line){invalid++;if(invalidSample.length<20)invalidSample.push(line);}
  function valid(row){return Array.isArray(row)&&row.length===header.length&&!!parsePontualDateTime(valueAt(row,cols.scheduled))&&!!valueAt(row,cols.lineCode)&&!!valueAt(row,cols.itineraryCode);}
  function consume(){
    if(!raw)return;
    let row=csvRow(raw,delimiter);
    if(!valid(row)){
      const parts=raw.split(delimiter),a=cols.annotation;
      if(a>=0&&parts.length>=header.length){
        const trailing=header.length-a-1;
        const rebuilt=[...parts.slice(0,a),parts.slice(a,parts.length-trailing).join(delimiter),...parts.slice(parts.length-trailing)];
        if(valid(rebuilt)){row=rebuilt;recovered++;}
      }
    }
    if(!valid(row)){reject(startLine);raw="";return;}
    records++;
    const item=Object.fromEntries(Object.entries(cols).map(([key,i])=>[key,valueAt(row,i)]));
    const departure=parsePontualDateTime(item.scheduled),arrival=parsePontualDateTime(item.arrival);
    let arrivalMinute=null;
    if(arrival){const offset=(Date.parse(arrival.date)-Date.parse(departure.date))/86400000;const val=offset*1440+arrival.minute;if(val>=departure.minute&&val<=2879)arrivalMinute=val;}
    onRecord({...item,date:departure.date,departureMinute:departure.minute,arrivalMinute,company:item.company||UNKNOWN_COMPANY,km:number(item.km),sourceLine:startLine});
    raw="";
  }
  function line(s){
    lineNo++;
    if(!cols){
      if(!s.trim())return;
      s=s.replace(/^\uFEFF/,"");
      delimiter=[";","\t",","].map(d=>[d,s.split(d).length]).sort((a,b)=>b[1]-a[1])[0][0];
      header=csvRow(s,delimiter)||[];
      const names=header.map(clean);
      cols=Object.fromEntries(Object.entries(aliases).map(([k,keys])=>[k,names.findIndex(name=>keys.map(clean).includes(name))]));
      if(REQUIRED.some(k=>cols[k]<0))throw new Error("Layout não reconhecido: o CSV precisa de Linha, Itinerário, Horário agendado, OSO e Tabela.");
      return;
    }
    const prefix=s.split(delimiter).map(v=>v.startsWith('"')&&v.endsWith('"')?v.slice(1,-1):v);
    // O Pontual possui anotações livres multilinha, inclusive aspas malformadas.
    // O horário agendado no campo identificado delimita o início de um registro.
    if(parsePontualDateTime(valueAt(prefix,cols.scheduled))&&valueAt(prefix,cols.lineCode)&&valueAt(prefix,cols.itineraryCode)){
      consume();raw=s;startLine=lineNo;
    }else if(raw){raw+="\n"+s;if(raw.length>2*1024*1024){reject(startLine);raw="";}}
    else if(s.trim())reject(lineNo);
  }
  return {
    push(chunk){buffer+=chunk;let start=0,end;while((end=buffer.indexOf("\n",start))!==-1){line(buffer.slice(start,end).replace(/\r$/,""));start=end+1;}buffer=buffer.slice(start);},
    finish(){if(buffer)line(buffer.replace(/\r$/,""));consume();if(!cols)throw new Error("Arquivo CSV vazio.");return {records,recovered,invalid,invalidSample,hasVehicle:cols.vehicle>=0,hasOperation:cols.state>=0||cols.compliance>=0||cols.actual>=0||cols.finished>=0,hasCompany:cols.company>=0};},
  };
}
export async function readPontualTripFile(file,onRecord,onProgress=()=>{}){
  if(!file||file.size>TRIP_FILE_LIMIT)throw new Error("Selecione um CSV de até 250 MB.");
  const parser=createPontualTripReader({onRecord}),decoder=new TextDecoder("utf-8",{fatal:true}),reader=file.stream().getReader();
  let bytes=0,last=0;
  try{
    for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;parser.push(decoder.decode(value,{stream:true}));if(Date.now()-last>100){last=Date.now();onProgress(Math.round(bytes/file.size*100));await new Promise(resolve=>setTimeout(resolve,0));}}
    parser.push(decoder.decode());onProgress(100);return parser.finish();
  }finally{reader.releaseLock();}
}
export function groupPontualDay(rows){
  const groups=new Map(),seen=new Map();let duplicates=0,sourceConflicts=0;
  for(const row of rows){
    const journeyKey=JSON.stringify([row.company,row.date,row.oso,row.tableCode,row.lineCode,row.itineraryCode,row.departureMinute,row.departurePoint]);
    const fingerprint=JSON.stringify([row.arrivalMinute,row.km,row.vehicle,row.vehicleType,row.sign]);
    if(seen.has(journeyKey)){
      if(seen.get(journeyKey)===fingerprint){duplicates++;continue;}
      sourceConflicts++;
    }else seen.set(journeyKey,fingerprint);
    // Um carro/tabela da OSO pode operar em várias linhas ao longo do dia.
    // Sem OSO ou tabela, não agrupar arbitrariamente os registros desconhecidos.
    const key=JSON.stringify([row.oso,row.tableCode,(!row.oso||!row.tableCode)?journeyKey:""]);
    if(!groups.has(key))groups.set(key,{key,oso:row.oso,tableCode:row.tableCode,rows:[],prefixes:new Set(),matched:0,lines:new Set()});
    const g=groups.get(key);g.rows.push(row);g.lines.add(row.lineCode);if(row.vehicle){g.prefixes.add(row.vehicle);g.matched++;}
  }
  const tables=[...groups.values()].map(g=>{
    const sorted=g.rows.sort((a,b)=>a.departureMinute-b.departureMinute);
    const prefixes=[...g.prefixes].sort();
    return {sourceKey:g.key,oso:g.oso,tableCode:g.tableCode,vehicleType:[...new Set(sorted.map(r=>r.vehicleType).filter(Boolean))].join(" / "),vehiclePrefix:"",suggestedVehicle:prefixes.length===1&&g.matched===sorted.length?prefixes[0]:"",prefixes,associationCount:g.matched,lineCount:g.lines.size,needsTableReview:!g.oso||!g.tableCode,
      movements:sorted.map(r=>({kind:"service",accounting:"unclassified",tripType:"unknown",lineCode:r.lineCode,itineraryCode:r.itineraryCode,origin:r.departurePoint,destination:"",startMinute:r.departureMinute,endMinute:r.arrivalMinute,km:r.km,notes:r.sign||""}))};
  }).sort((a,b)=>a.oso.localeCompare(b.oso,"pt-BR",{numeric:true})||a.tableCode.localeCompare(b.tableCode,"pt-BR",{numeric:true}));
  return {tables,duplicates,sourceConflicts,stableVehicles:tables.filter(t=>t.suggestedVehicle).length,mixedVehicles:tables.filter(t=>t.prefixes.length>1).length,missingTable:tables.filter(t=>t.needsTableReview).length,tripCount:tables.reduce((n,t)=>n+t.movements.length,0)};
}

// Comparação de programação por OSO, sem assumir que um código novo substituiu outro.
export function compareOsoProgramming(previous,next){
  function index(tables){
    const byOso=new Map();
    for(const table of tables){
      if(table.active===false||!table.oso)continue;
      if(!byOso.has(table.oso))byOso.set(table.oso,[]);
      const trips=(table.movements||[]).filter(m=>m.kind==="service").map(m=>JSON.stringify([m.lineCode,m.itineraryCode,m.origin,m.startMinute,m.endMinute,m.km])).sort();
      byOso.get(table.oso).push(JSON.stringify([table.tableCode,trips]));
    }
    return new Map([...byOso].map(([oso,rows])=>[oso,JSON.stringify(rows.sort())]));
  }
  const old=index(previous),incoming=index(next),added=[],absent=[],same=[],changed=[];
  for(const [oso,value] of incoming)if(!old.has(oso))added.push(oso);else if(old.get(oso)===value)same.push(oso);else changed.push(oso);
  for(const oso of old.keys())if(!incoming.has(oso))absent.push(oso);
  return {added:added.sort(),absent:absent.sort(),same:same.sort(),changed:changed.sort()};
}
