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
