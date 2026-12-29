import test from "node:test";
import assert from "node:assert/strict";
import { parsePontualKml, pontualDate, normalizePontualPoint } from "../src/domain/transportPontual.js";
import { readEmployeeCsv, previewEmployeeImport } from "../src/domain/transportEmployeeImport.js";

function leaf(code, from, to, coords="-40.1,-20.1 -40.2,-20.2") {
  const title=code+" ("+from+" - "+to+")";
  return `<Folder><name>${title}</name><Placemark><name>${title} - Ponto Inicial</name><Point><coordinates>-40.1,-20.1</coordinates></Point></Placemark><Placemark><name>${title} - Trajeto</name><LineString><coordinates>${coords}</coordinates></LineString></Placemark><Placemark><name>${title} - Ponto Final</name><Point><coordinates>-40.2,-20.2</coordinates></Point></Placemark></Folder>`;
}
const sample = `<kml><Document><Folder><name>010</name><Folder><name>010I</name>${leaf("010I","...","01/01/2026")}${leaf("010I","01/01/2026","...")}</Folder></Folder></Document></kml>`;
test("KML preserva versões e identifica coordenadas idênticas sem apagar vigências",()=>{
 const r=parsePontualKml(sample);assert.equal(r.rows.length,2);assert.equal(r.counts.geometries,1);assert.equal(r.counts.repeatedGeometries,1);assert.equal(r.rows[0].startDate,"");assert.equal(r.rows[1].endDate,"");assert.equal(r.rows[1].lineCode,"010");assert.equal(r.rows[1].coordinates.length,2);
});
test("KML valida datas, coordenadas e entradas externas",()=>{
 assert.throws(()=>pontualDate("31/02/2026"));assert.throws(()=>normalizePontualPoint("181,0"));assert.throws(()=>parsePontualKml("<!DOCTYPE x>"+sample));
 const mixed=sample.replace("-40.2,-20.2</coordinates></LineString>","181,0</coordinates></LineString>");
 assert.equal(parsePontualKml(mixed).errors.length,1);
});
test("importação CSV preserva 1200 matrículas de texto, mapeia função e detecta duplicados",()=>{
 const csv="Matrícula;Nome;Cargo;Ativo\n"+Array.from({length:1200},(_,i)=>String(i+1).padStart(6,"0")+";Pessoa "+i+";Motorista;Sim").join("\n");
 const data=readEmployeeCsv(csv),result=previewEmployeeImport(data,data.mapping);
 assert.equal(result.rows.length,1200);assert.equal(result.rows[0].employeeCode,"000001");assert.equal(result.rows[0].role,"driver");assert.equal(result.errors.length,0);
 const dup=readEmployeeCsv(csv+"\n000001;Duplicado;Cobrador;Sim");const detected=previewEmployeeImport(dup,dup.mapping);assert.equal(detected.rows.length,1199);assert.equal(detected.errors.length,1);
});
test("CSV interpreta aspas, funções personalizadas e não apaga campos não mapeados",()=>{
 const data=readEmployeeCsv('Registro;Nome Completo;Cargo\n0007;"Nome; Composto";Condutor');
 const result=previewEmployeeImport(data,data.mapping,{Condutor:"driver"});assert.equal(result.errors.length,0);assert.equal(result.rows[0].name,"Nome; Composto");assert.equal(result.rows[0].employeeCode,"0007");assert.ok(!("email" in result.rows[0]));
});
test("CSV com cabeçalho CHAPA e situação A reconhece colunas, ignora linhas vazias e lista códigos desconhecidos por quantidade",()=>{
 const groups=[["A",316],["AUX PREVIDENCIA",12],["LICENCA SEM REMUNERAÇÃO",2],["SEGURANÇA",1],["LICENÇA SINDICAL",1],["MANUTENÇÃO",1],["TRAFEGO",1]];
 let index=0;
 const csv="\uFEFFCHAPA;NOME;FUNCAO;DATA ADMISSAO;DT NASC;SEXO;SITUACAO\r\n"+groups.flatMap(([status,n])=>Array.from({length:n},()=>String(++index).padStart(6,"0")+";Pessoa teste "+index+";MOTORISTA;01/01/2020;01/01/1990;X;"+status)).join("\r\n")+"\r\n"+";;;;;;\r\n".repeat(2079);
 const data=readEmployeeCsv(csv);
 assert.equal(data.records.length,334);
 assert.equal(data.emptyRows,2079);
 assert.deepEqual(data.mapping,{employeeCode:0,name:1,role:2,phone:-1,email:-1,active:6});
 const initial=previewEmployeeImport(data,data.mapping);
 assert.equal(initial.rows.length,316);
 assert.equal(initial.errors.length,6);
 assert.equal(initial.statusGroups.length,7);
 assert.equal(initial.statusGroups.filter(g=>g.resolution==="unresolved").reduce((n,g)=>n+g.count,0),18);
 assert.equal(initial.statusGroups[0].value,"A");
 assert.equal(initial.statusGroups[0].resolution,"active");
 assert.ok(initial.errors.some(e=>e.includes("AUX PREVIDENCIA")&&e.includes("12 registro(s)")));
 // Exemplo de decisões explícitas para o teste, não regra de RH do arquivo real.
 const statusMap={"AUX PREVIDENCIA":"inactive","LICENCA SEM REMUNERAÇÃO":"inactive","LICENÇA SINDICAL":"inactive","SEGURANÇA":"preserve","MANUTENÇÃO":"preserve","TRAFEGO":"preserve"};
 const resolved=previewEmployeeImport(data,data.mapping,{},statusMap);
 assert.equal(resolved.errors.length,0);
 assert.equal(resolved.rows.length,334);
 assert.deepEqual(resolved.statusSummary,{active:316,inactive:15,preserve:3});
 assert.equal(resolved.rows[0].employeeCode,"000001");
 assert.ok(resolved.rows.every(r=>Object.keys(r).every(k=>["employeeCode","name","role","active"].includes(k))));
 assert.ok(!Object.hasOwn(resolved.rows.at(-1),"active"));
});
test("mapeamento explícito substitui a sugestão automática, não altera situação quando solicitado e rejeita mapas inválidos",()=>{
 const data=readEmployeeCsv("CHAPA;NOME;FUNCAO;SITUACAO\n0001;Teste 1;MOTORISTA;A\n0002;Teste 2;MOTORISTA;X\n0003;Teste 3;MOTORISTA;\n0004;Teste 4;MOTORISTA;__proto__");
 const result=previewEmployeeImport(data,data.mapping,{},JSON.parse('{"A":"inactive","X":"preserve","":"active","__proto__":"inactive"}'));
 assert.equal(result.errors.length,0);
 assert.deepEqual(result.rows.map(r=>r.active),[false,undefined,true,false]);
 assert.equal(previewEmployeeImport(data,data.mapping,{},{"X":"maybe"}).rows.length,2);
 const omitted=previewEmployeeImport(data,{...data.mapping,active:-1},{},{A:"inactive"});
 assert.equal(omitted.errors.length,0);
 assert.equal(omitted.rows.length,4);
 assert.equal(omitted.statusGroups.length,0);
 assert.ok(omitted.rows.every(r=>!("active" in r)));
});
