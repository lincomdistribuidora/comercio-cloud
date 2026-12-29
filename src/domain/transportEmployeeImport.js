// CSV genérico com mapeamento de colunas. Não depende de API ou layout proprietário do Globus.
const normalize = (v) => String(v || "").normalize("NFD").replace(/\p{M}/gu,"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"");
const ALIASES = { employeeCode:["matricula","chapa","codigo","codfuncionario","codcolaborador","registro","employeecode"], name:["nome","nomecompleto","funcionario","colaborador","name"], role:["funcao","cargo","role"], phone:["telefone","celular","whatsapp","phone"], email:["email","correioeletronico"], active:["ativo","situacao","status","active"] };
const ROLES = { motorista:"driver", driver:"driver", cobrador:"collector", collector:"collector", fiscal:"inspector", fiscaldeterminal:"inspector", inspector:"inspector", assistentedetrafego:"dispatcher",escalante:"scheduler",scheduler:"scheduler",videomonitoramento:"monitor",monitor:"monitor",juridico:"legal",legal:"legal",soltador:"dispatcher", soltadordeveiculos:"dispatcher", dispatcher:"dispatcher", manutencao:"maintenance", maintenance:"maintenance", planejamento:"planner", planner:"planner", administrador:"manager", gestor:"manager", manager:"manager", colaborador:"seller", seller:"seller" };
function parseDelimited(text, delimiter) {
  const rows=[];let row=[],value="",quoted=false,atStart=true,emptyRows=0;
  const field=()=>{row.push(value.trim());value="";atStart=true;};
  const finish=()=>{field();if(row.some(Boolean))rows.push(row);else emptyRows++;row=[];};
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){if(c==='"'){if(text[i+1]==='"'){value+='"';i++;}else quoted=false;}else value+=c;}
    else if(c===delimiter){field();}
    else if(c==="\n"){finish();}
    else if(c==="\r"){if(text[i+1]==="\n")i++;finish();}
    else if(c==='"'&&atStart){quoted=true;atStart=false;}
    else{value+=c;atStart=false;}
  }
  if(quoted)throw new Error("CSV com campo entre aspas não encerrado.");
  if(value||row.length)finish();
  return {rows,emptyRows};
}
export function readEmployeeCsv(text) {
  if(typeof text!=="string"||text.length>10*1024*1024)throw new Error("CSV inválido ou maior que 10 MB.");
  text=text.replace(/^\uFEFF/,"");
  const first=text.split(/\r?\n/,1)[0];
  const delimiter=[";","\t",","].map(d=>[d,first.split(d).length]).sort((a,b)=>b[1]-a[1])[0][0];
  const {rows,emptyRows}=parseDelimited(text,delimiter);
  const [headers,...records]=rows;
  if(!headers||headers.length<2||!records.length||records.length>50000)throw new Error("CSV deve conter cabeçalho e de 1 a 50.000 colaboradores.");
  const mapping=Object.fromEntries(Object.entries(ALIASES).map(([key,list])=>[key,headers.findIndex(h=>list.includes(normalize(h)))]));
  return {headers,records,mapping,emptyRows};
}
// A é a abreviação de ativo sugerida para exportações cadastrais; a tela sempre
// mostra a interpretação e permite substituí-la. Outros códigos não são presumidos.
export const employeeStatusChoices = Object.freeze([
  ["active","Ativo · disponível no cadastro operacional"],
  ["inactive","Inativo · indisponível no cadastro operacional"],
  ["preserve","Não alterar situação (novos: ativos)"],
]);
export function automaticEmployeeStatus(value) {
  if(value===""||value===undefined)return "preserve";
  const status=normalize(value);
  if(["a","sim","s","1","true","ativo","active"].includes(status))return "active";
  if(["nao","n","0","false","inativo","inactive","demitido","desligado"].includes(status))return "inactive";
  return "unresolved";
}
export function resolveEmployeeStatus(value,statusMap={}) {
  const selected=Object.hasOwn(statusMap,value)?statusMap[value]:"";
  if(selected==="")return automaticEmployeeStatus(value);
  return employeeStatusChoices.some(([code])=>code===selected)?selected:"unresolved";
}
export function employeeStatusGroups({headers,records},mapping,statusMap={}) {
  const column=mapping.active;
  if(!Number.isInteger(column)||column<0||column>=headers.length)return [];
  const counts=new Map();
  for(const row of records){
    const value=row[column]??"";
    counts.set(value,(counts.get(value)||0)+1);
  }
  return [...counts].map(([value,count])=>({value,count,automatic:automaticEmployeeStatus(value),resolution:resolveEmployeeStatus(value,statusMap)}))
    .sort((a,b)=>b.count-a.count||a.value.localeCompare(b.value,"pt-BR"));
}
export function previewEmployeeImport({headers,records},mapping,roleMap={},statusMap={}) {
  const statusGroups=employeeStatusGroups({headers,records},mapping,statusMap);
  const emptySummary={active:0,inactive:0,preserve:0};
  const fields=["employeeCode","name","role"];
  if(fields.some(k=>!Number.isInteger(mapping[k])||mapping[k]<0||mapping[k]>=headers.length)||new Set(fields.map(k=>mapping[k])).size!==fields.length)return {rows:[],errors:["Selecione colunas distintas para matrícula, nome e função."],statusGroups,statusSummary:emptySummary};
  const rows=[],errors=[],byCode=new Map(),invalidCodes=new Set(),unrecognizedStatuses=new Map();
  const get=(r,k)=> Number.isInteger(mapping[k])&&mapping[k]>=0&&mapping[k]<headers.length?r[mapping[k]]:undefined;
  for(let i=0;i<records.length;i++){
    const row=records[i];
    if(row.length!==headers.length){errors.push("Registro "+(i+2)+": quantidade de colunas diferente do cabeçalho.");continue;}
    const employeeCode=get(row,"employeeCode"),name=get(row,"name"),sourceRole=get(row,"role"),role=(Object.hasOwn(roleMap,sourceRole)?roleMap[sourceRole]:"")||(Object.hasOwn(ROLES,normalize(sourceRole))?ROLES[normalize(sourceRole)]:"");
    if(!employeeCode||employeeCode.length>80||!name||name.length>160||!role){errors.push("Registro "+(i+2)+": confira matrícula, nome e função.");continue;}
    if(byCode.has(employeeCode)){invalidCodes.add(employeeCode);errors.push("Matrícula repetida: "+employeeCode);continue;}
    const emp={employeeCode,name,role};
    const email=get(row,"email"),phone=get(row,"phone"),active=get(row,"active");
    if(email!==undefined){if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){errors.push("Registro "+(i+2)+": e-mail inválido.");continue;}emp.email=email;}
    if(phone!==undefined)emp.phone=phone;
    if(active!==undefined){
      const status=resolveEmployeeStatus(active,statusMap);
      if(status==="active")emp.active=true;
      else if(status==="inactive")emp.active=false;
      else if(status==="unresolved"){
        unrecognizedStatuses.set(active,(unrecognizedStatuses.get(active)||0)+1);
        continue;
      }
      // Omitir a propriedade preserva a situação existente; novos cadastros são ativos pelo servidor.
    }
    byCode.set(employeeCode,emp);rows.push(emp);
  }
  for(const [value,count] of unrecognizedStatuses)errors.push("Situação não reconhecida: "+(value||"(em branco)")+" · "+count+" registro(s). Defina o mapeamento da situação.");
  const validRows=rows.filter(r=>!invalidCodes.has(r.employeeCode));
  const statusSummary=validRows.reduce((totals,r)=>{
    totals[r.active===true?"active":r.active===false?"inactive":"preserve"]++;
    return totals;
  },{...emptySummary});
  return {rows:validRows,errors,statusGroups,statusSummary};
}
export const employeeRoleChoices=Object.entries({driver:"Motorista",collector:"Cobrador",inspector:"Fiscal",dispatcher:"Assistente de Tráfego",scheduler:"Escalante",monitor:"Videomonitoramento",legal:"Jurídico",maintenance:"Manutenção",planner:"Planejamento",manager:"Administrador",seller:"Colaborador"});
