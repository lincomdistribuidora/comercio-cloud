import test from "node:test";
import assert from "node:assert/strict";
import { handleTransportPlanningData } from "../src/transportPlanningData.js";
import { MemoryFirestore } from "./memoryFirestore.js";
const modules=new Set(["transport_planning","transport_traffic_admin","transport_staff"]);
const route={lineCode:"010",itineraryCode:"010I",startDate:"2026-01-01",endDate:"",coordinates:["-40.1,-20.1","-40.2,-20.2"],initialPoint:"-40.1,-20.1",finalPoint:"-40.2,-20.2"};
function createContext(){
 const db=new MemoryFirestore();
 const call=(action,data={},overrides={})=>handleTransportPlanningData({action,data,tenantRef:db.doc("tenants/t1"),uid:"admin",member:{role:"owner"},enabledModules:modules,hasPermission:()=>true,db,...overrides});
 return {db,call};
}
test("importação transacional de KML reaproveita geometria e não duplica versões",async()=>{
 const {db,call}=createContext();
 const rows=[route,{...route,itineraryCode:"010V"}];
 const first=await call("importItineraries",{rows});assert.equal(first.created,2);assert.equal(first.newGeometries,1);
 const second=await call("importItineraries",{rows});assert.equal(second.skipped,2);assert.equal(second.newGeometries,0);
 const finish=await call("importItineraries",{rows:[{...route,endDate:"2026-12-01"}]});assert.equal(finish.closed,1);
 const impossible=await call("importItineraries",{rows:[{...route,coordinates:["0,0","1,1"]}]});assert.equal(impossible.conflicts.length,1);
 const list=await call("listItineraries",{lineCode:"010"});assert.equal(list.rows.length,2);assert.equal(list.rows.find(r=>r.itineraryCode==="010I").endDate,"2026-12-01");
 assert.equal([...db.docs.keys()].filter(p=>p.includes("transportRouteGeometries")).length,1);
 assert.equal((await call("getItineraryGeometry",{geometryId:list.rows[0].geometryId})).coordinates.length,2);
 await assert.rejects(call("getItineraryGeometry",{geometryId:list.rows[0].geometryId},{tenantRef:db.doc("tenants/t2")}),/não encontrado/);
});
test("importação de funcionários atualiza matrícula e preserva dados não mapeados",async()=>{
 const {db,call}=createContext();db.seed("tenants/t1/transportData/employees/records/legacy",{employeeCode:"00001",name:"Anterior",role:"driver",phone:"123"});
 let res=await call("importEmployees",{rows:[{employeeCode:"00001",name:"Novo",role:"driver"},{employeeCode:"00002",name:"Pessoa",role:"collector"}]});assert.equal(res.updated,1);assert.equal(res.created,1);
 res=await call("importEmployees",{rows:[{employeeCode:"00001",name:"Novo",role:"driver"}]});assert.equal(res.skipped,1);
 assert.equal(db.docs.get("tenants/t1/transportData/employees/records/legacy").phone,"123");
 for(let i=0;i<600;i++)db.seed("tenants/t1/transportData/employees/records/test"+String(i).padStart(4,"0"),{employeeCode:"T"+i,name:"Pessoa",role:"driver"});
 let cursor="",received=[];do{const p=await call("listEmployeesPage",{cursor});received.push(...p.rows);cursor=p.nextCursor;}while(cursor);
 assert.equal(received.length,602);assert.equal(new Set(received.map(r=>r.id)).size,602);
});
test("regras administrativas são privadas e guardam revisões",async()=>{
 const {db,call}=createContext();const record={effectiveDate:"2026-12-01",normalMinutes:420,circularTripWeight:1,directionTripWeight:0.5,fullThreshold:91};
 assert.equal((await call("saveWorkRule",{record})).version,1);assert.equal((await call("saveWorkRule",{record:{...record,normalMinutes:440}})).version,2);
 assert.equal((await call("listWorkRules")).rows[0].normalMinutes,440);
 assert.equal(db.docs.get("tenants/t1/transportData/workRules/records/2026-12-01/history/1").normalMinutes,420);
 await assert.rejects(call("listWorkRules",{},{hasPermission:()=>false}),/permissão/);
 await assert.rejects(call("listEmployeesPage",{},{member:{role:"driver"}}),/permissão/);
});
