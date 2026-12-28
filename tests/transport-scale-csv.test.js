import test from "node:test";
import assert from "node:assert/strict";
import {createPontualTripReader,groupPontualDay,parsePontualDateTime,compareOsoProgramming} from "../src/domain/transportScaleCsv.js";
const header="Linha;Itinerário;Bandeira;Ponto de Pártida;Horário agendado;OSO;Tabela;Empresa;Associação veiculo;Situação viagem;Situação anotação;Quilometragem itinerário;Horário de Chegada Programado";
function read(content){const rows=[],p=createPontualTripReader({onRecord:r=>rows.push(r)});for(let i=0;i<content.length;i+=29)p.push(content.slice(i,i+29));return {rows,stats:p.finish()};}
test("Pontual agrupa carro por OSO e tabela, mesmo em linhas diferentes; não presume prefixo variável",()=>{
 const data=header+"\n501;501I;Linha A;P1;01/12/2026 05:22;61240;5;Empresa Teste;0001;Viagem concluída;Anotação\ncom quebra;10.5;01/12/2026 07:05\n551;551V;Linha B;P2;01/12/2026 07:05;61240;5;Empresa Teste;0002;Viagem concluída;;11;01/12/2026 09:50";
 const {rows,stats}=read(data);assert.equal(stats.records,2);assert.equal(stats.invalid,0);assert.equal(stats.hasVehicle,true);
 const grouped=groupPontualDay(rows);assert.equal(grouped.tables.length,1);assert.equal(grouped.tables[0].lineCount,2);assert.equal(grouped.mixedVehicles,1);assert.equal(grouped.tables[0].suggestedVehicle,"");assert.equal(grouped.tables[0].movements[0].accounting,"unclassified");
});
test("exportação sem operação, sem associação e chegada após meia-noite",()=>{
 const data='Linha;Itinerário;Horário agendado;OSO;Tabela;Empresa;Horário de Chegada Programado\n"010";"010I";"01/12/2026 23:25";"123";"01";"Empresa A";"02/12/2026 00:50"';
 const {rows,stats}=read(data);assert.equal(stats.records,1);assert.equal(stats.hasVehicle,false);assert.equal(stats.hasOperation,false);assert.equal(rows[0].arrivalMinute,1490);assert.equal(rows[0].tableCode,"01");assert.equal(groupPontualDay(rows).tables[0].suggestedVehicle,"");
});
test("tabela ausente fica isolada e duplicidade conflitante é sinalizada",()=>{
 const row={company:"A",date:"2026-12-01",oso:"1",tableCode:"",lineCode:"010",itineraryCode:"I",departurePoint:"P",departureMinute:100,arrivalMinute:200,km:5,vehicle:""};
 const result=groupPontualDay([row,{...row},{...row,departureMinute:300},{...row,km:6}]);
 assert.equal(result.duplicates,1);assert.equal(result.sourceConflicts,1);assert.equal(result.missingTable,2);
 assert.equal(parsePontualDateTime("31/02/2026 09:00"),null);
});

test("compara OSOs novas, ausentes e modificadas sem confundir prefixos",()=>{
 const movement={kind:"service",lineCode:"010",itineraryCode:"010I",origin:"P",startMinute:60,endMinute:120,km:10};
 const t=(oso,move=movement)=>({oso,tableCode:"1",movements:[move]});
 const old=[t("1"),t("2"),t("3")],next=[{...t("1"),vehiclePrefix:"999"},t("2",{...movement,startMinute:70}),t("4")];
 assert.deepEqual(compareOsoProgramming(old,next),{added:["4"],absent:["3"],same:["1"],changed:["2"]});
});
