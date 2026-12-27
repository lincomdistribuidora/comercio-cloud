import { normalizeCpf } from "./peopleDevelopment.js";
import { normalized, normalizePayrollRow, hoursToMinutes, validateAttendance } from "./hrAnalytics.js";

const aliases={
  cpf:["cpf","documento","cpf colaborador"],name:["nome","nome completo","colaborador","name"],role:["cargo","funcao","cargo funcao","role"],
  admissionDate:["admissao","data admissao","data de admissao","admissiondate"],departureDate:["desligamento","data desligamento","data de desligamento","departuredate"],
  status:["situacao","status","situacao vinculo"],employeeCode:["matricula","codigo funcionario","employeecode"],email:["email","e mail"],phone:["telefone","celular","phone"],
  manager:["gestor","responsavel","manager"],branch:["filial","unidade","branch"],department:["departamento","department"],sector:["setor","sector"],area:["area"],
  month:["competencia","mes","month"],plannedHours:["horas previstas","horas contratadas","horas programadas","plannedhours"],absentHours:["horas ausentes","horas faltas","horas de ausencia","absenthours"],
};
const keyHeader=value=>normalized(value).replace(/[_-]/g," ").replace(/\s+/g," ");
const headerKey=value=>Object.keys(aliases).find(key=>aliases[key].includes(keyHeader(value)));
export const MAX_IMPORT_ROWS=5000;
export const PAYROLL_CSV="CPF;Nome;Cargo;Admissao;Matricula;Filial;Departamento;Setor;Area;Gestor;Situacao;Desligamento;Email;Telefone\r\n";
export const ATTENDANCE_CSV="CPF;Competencia;Horas previstas;Horas ausentes\r\n";
export function readCsv(text) {
  const value=String(text??"").replace(/^\uFEFF/,"");
  if(value.length>5_000_000)throw Error("O arquivo excede 5 MB.");
  const first=value.split(/\r?\n/,1)[0]||"";
  const delimiter=first.includes(";")?";":first.includes("\t")?"\t":",";
  const rows=[];let cells=[],cell="",quoted=false,line=1,firstLine=1;
  const pushRow=()=>{cells.push(cell);if(cells.some(part=>part.trim()))rows.push({line:firstLine,cells});cells=[];cell="";firstLine=line+1;};
  for(let i=0;i<value.length;i++){
    const char=value[i];
    if(char==='"'){
      if(quoted&&value[i+1]==='"'){cell+='"';i++;}
      else if(quoted)quoted=false;
      else if(!cell)quoted=true;
      else throw Error("Aspas inválidas na linha "+line+".");
    }else if(!quoted&&char===delimiter){cells.push(cell);cell="";}
    else if(char==="\n"||char==="\r"){
      if(char==="\r"&&value[i+1]==="\n")i++;
      if(quoted)cell+="\n";else pushRow();
      line++;
    }else cell+=char;
  }
  if(quoted)throw Error("Aspas não fechadas no CSV.");
  if(cell||cells.length)pushRow();
  if(rows.length<2)throw Error("Inclua o cabeçalho e pelo menos uma linha.");
  if(rows.length-1>MAX_IMPORT_ROWS)throw Error("Importe até 5.000 linhas por arquivo.");
  return rows;
}
export function previewHrCsv(text,kind) {
  const [header,...rows]=readCsv(text);
  const keys=header.cells.map(headerKey);
  const required=kind==="people"?["cpf","name","role","admissionDate"]:["cpf","month","plannedHours","absentHours"];
  if(required.some(key=>!keys.includes(key)))throw Error(kind==="people"?"Cabeçalho obrigatório: CPF, Nome, Cargo, Admissao.":"Cabeçalho obrigatório: CPF, Competencia, Horas previstas, Horas ausentes.");
  const found=keys.filter(Boolean);
  if(new Set(found).size!==found.length)throw Error("Não repita colunas reconhecidas no cabeçalho.");
  const seen=new Set(),valid=[],errors=[];
  for(const row of rows){
    try{
      if(row.cells.length!==header.cells.length)throw Error("Quantidade de colunas diferente do cabeçalho.");
      const values=Object.fromEntries(keys.flatMap((key,i)=>key?[[key,row.cells[i].trim()]]:[]));
      const cpf=normalizeCpf(values.cpf);
      if(kind==="people"){
        const person=normalizePayrollRow(values);
        if(seen.has(cpf))throw Error("CPF repetido no arquivo.");
        seen.add(cpf);
        // Preserva ausência de campos opcionais para o modo atualização.
        valid.push({line:row.line,person:values,preview:person});
      }else{
        const month=/^\d{2}\/\d{4}$/.test(values.month)?values.month.split("/").reverse().join("-"):values.month;
        const attendance=validateAttendance({month,plannedMinutes:hoursToMinutes(values.plannedHours),absentMinutes:hoursToMinutes(values.absentHours)});
        const key=cpf+"_"+month;
        if(seen.has(key))throw Error("CPF e competência repetidos no arquivo.");
        seen.add(key);valid.push({line:row.line,cpf,...attendance});
      }
    }catch(error){errors.push({line:row.line,message:error.message});}
  }
  return {valid,errors,total:rows.length};
}
export const csvCell=value=>{
  let text=value==null?"":String(value);
  // Neutraliza fórmulas ao abrir texto fornecido por usuários em planilhas.
  if(/^[=+\-@\t\r]/.test(text))text="'"+text;
  return '"'+text.replace(/"/g,'""')+'"';
};
export function reportCsv(report) {
  const columns=[["Lotação","name"],["Quadro inicial","opening"],["Quadro final","closing"],["Quadro médio","average"],["Admissões","admissions"],["Desligamentos","departures"],["Turnover (%)","turnover"],["Taxa de desligamento (%)","departureRate"],["Taxa de admissão (%)","admissionRate"],["Horas previstas","plannedMinutes"],["Horas ausentes","absentMinutes"],["Absenteísmo (%)","absenteeism"],["Registros de jornada","attendanceRecords"],["Registros esperados","expectedAttendanceRecords"],["Cobertura (%)","attendanceCoverage"],["Avaliações concluídas","evaluationsCompleted"],["Feedbacks concluídos","feedbacksCompleted"],["Treinamentos concluídos","trainingsCompleted"],["Trilhas concluídas","trailsCompleted"],["Metas concluídas","goalsCompleted"],["PDIs concluídos","pdisCompleted"],["Ações em aberto","developmentOpen"]];
  const lines=[columns.map(([label])=>label),[{name:"Total da seleção",...report.totals},...report.groups].map(row=>columns.map(([,key])=>["plannedMinutes","absentMinutes"].includes(key)?(row[key]/60).toFixed(2).replace(".",","):typeof row[key]==="number"?String(row[key]).replace(".",","):row[key]))];
  return [lines[0],...lines[1]].map(row=>row.map(csvCell).join(";")).join("\r\n");
}
