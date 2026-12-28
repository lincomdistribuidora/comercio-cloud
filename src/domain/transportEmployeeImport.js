// CSV genérico com mapeamento de colunas. Não depende de API ou layout proprietário do Globus.
const normalize = (v) => String(v || "").normalize("NFD").replace(/\p{M}/gu,"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"");
const ALIASES = { employeeCode:["matricula","codigo","codfuncionario","codcolaborador","registro","employeecode"], name:["nome","nomecompleto","funcionario","colaborador","name"], role:["funcao","cargo","role"], phone:["telefone","celular","whatsapp","phone"], email:["email","correioeletronico"], active:["ativo","situacao","status","active"] };
const ROLES = { motorista:"driver", driver:"driver", cobrador:"collector", collector:"collector", fiscal:"inspector", fiscaldeterminal:"inspector", inspector:"inspector", assistentedetrafego:"dispatcher",escalante:"scheduler",scheduler:"scheduler",videomonitoramento:"monitor",monitor:"monitor",juridico:"legal",legal:"legal",soltador:"dispatcher", soltadordeveiculos:"dispatcher", dispatcher:"dispatcher", manutencao:"maintenance", maintenance:"maintenance", planejamento:"planner", planner:"planner", administrador:"manager", gestor:"manager", manager:"manager", colaborador:"seller", seller:"seller" };
function parseDelimited(text, delimiter) {
  const rows=[];let row=[],value="",quoted=false,atStart=true;
  const field=()=>{row.push(value.trim());value="";atStart=true;};
  const finish=()=>{field();if(row.some(Boolean))rows.push(row);row=[];};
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
  return rows;
}
export function readEmployeeCsv(text) {
  if(typeof text!=="string"||text.length>10*1024*1024)throw new Error("CSV inválido ou maior que 10 MB.");
  text=text.replace(/^\uFEFF/,"");
  const first=text.split(/\r?\n/,1)[0];
  const delimiter=[";","\t",","].map(d=>[d,first.split(d).length]).sort((a,b)=>b[1]-a[1])[0][0];
  const [headers,...records]=parseDelimited(text,delimiter);
  if(!headers||headers.length<2||!records.length||records.length>50000)throw new Error("CSV deve conter cabeçalho e de 1 a 50.000 colaboradores.");
  const mapping=Object.fromEntries(Object.entries(ALIASES).map(([key,list])=>[key,headers.findIndex(h=>list.includes(normalize(h)))]));
  return {headers,records,mapping};
}
export function previewEmployeeImport({headers,records},mapping,roleMap={}) {
  const fields=["employeeCode","name","role"];
  if(fields.some(k=>!Number.isInteger(mapping[k])||mapping[k]<0||mapping[k]>=headers.length)||new Set(fields.map(k=>mapping[k])).size!==fields.length)return {rows:[],errors:["Selecione colunas distintas para matrícula, nome e função."]};
  const rows=[],errors=[],byCode=new Map(),invalidCodes=new Set();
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
    if(active){const s=normalize(active);if(["sim","s","1","true","ativo","active"].includes(s))emp.active=true;else if(["nao","n","0","false","inativo","inactive","demitido","desligado"].includes(s))emp.active=false;else{errors.push("Registro "+(i+2)+": situação não reconhecida.");continue;}}
    byCode.set(employeeCode,emp);rows.push(emp);
  }
  return {rows:rows.filter(r=>!invalidCodes.has(r.employeeCode)),errors};
}
export const employeeRoleChoices=Object.entries({driver:"Motorista",collector:"Cobrador",inspector:"Fiscal",dispatcher:"Assistente de Tráfego",scheduler:"Escalante",monitor:"Videomonitoramento",legal:"Jurídico",maintenance:"Manutenção",planner:"Planejamento",manager:"Administrador",seller:"Colaborador"});
