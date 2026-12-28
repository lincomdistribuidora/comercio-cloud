import test from "node:test";
import assert from "node:assert/strict";
import { prepareItinerary, itineraryDecision, prepareWorkRule, equivalentTrips, prepareImportedEmployee } from "../src/domain/transportPlanningRules.js";
const route={lineCode:"010",itineraryCode:"010I",startDate:"2026-01-01",endDate:"",coordinates:["-40.1,-20.1","-40.2,-20.2"],initialPoint:"-40.1,-20.1",finalPoint:"-40.2,-20.2"};
test("identidade da versão não depende do término; geometria idêntica é reutilizável",()=>{
 const a=prepareItinerary(route),b=prepareItinerary({...route,endDate:"2026-12-01"}),c=prepareItinerary({...route,startDate:"2026-12-01"});
 assert.equal(a.id,b.id);assert.equal(a.geometryId,c.geometryId);assert.notEqual(a.id,c.id);assert.equal(itineraryDecision(null,a.metadata),"create");assert.equal(itineraryDecision(a.metadata,a.metadata),"skip");assert.equal(itineraryDecision(a.metadata,b.metadata),"close");assert.equal(itineraryDecision(b.metadata,a.metadata),"skip");
 const different=prepareItinerary({...route,coordinates:[...route.coordinates,"-40.3,-20.3"]});assert.equal(itineraryDecision(a.metadata,different.metadata),"conflict");
});
test("validar coordenadas e datas no servidor sem confiar no cliente",()=>{
 assert.throws(()=>prepareItinerary({...route,coordinates:["181,0","0,0"]}));assert.throws(()=>prepareItinerary({...route,endDate:"2025-12-01"}));assert.throws(()=>prepareItinerary({...route,startDate:"2026-02-30"}));
});
test("regras de vigência, horas normais e equivalência circular/trecho",()=>{
 const rule=prepareWorkRule({effectiveDate:"2026-12-01",normalMinutes:420,circularTripWeight:1,directionTripWeight:0.5,fullThreshold:91});
 assert.equal(rule.normalMinutes,420);assert.equal(rule.driverSalary,null);assert.equal(rule.overtimePercent,null);assert.equal(equivalentTrips(3,4,rule),5);
 assert.throws(()=>prepareWorkRule({...rule,overtimePercent:-1}));assert.throws(()=>prepareWorkRule({...rule,normalMinutes:0}));assert.throws(()=>equivalentTrips(-1,2,rule));
});
test("matrícula mantém zeros e dados opcionais ausentes não sobrescrevem cadastro",()=>{
 const employee=prepareImportedEmployee({employeeCode:"00001",name:"Pessoa",role:"collector"});assert.equal(employee.employeeCode,"00001");assert.ok(!("email" in employee));
 assert.throws(()=>prepareImportedEmployee({employeeCode:"",name:"Pessoa",role:"collector"}));
 assert.throws(()=>prepareImportedEmployee({employeeCode:"1",name:"Pessoa",role:"unknown"}));
});
