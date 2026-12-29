// Esquema estrito do laboratório de cadastro de transporte. Campos não listados
// (contato, documentos, arquivos, credenciais, localização/GPS, salários etc.) nunca saem.
export const TRANSPORT_SIMULATION_DATASETS = Object.freeze([
  {id:"lines",modules:["transport_planning"],fields:[["code","text",true],["name","text",true],["routeType","text"],["circularMode","text"],["startDate","date"],["endDate","date"],["status","text"]]},
  {id:"dayTypes",modules:["transport_planning","transport_scheduling"],fields:[["code","text",true],["name","text",true],["active","boolean"]]},
  {id:"departments",modules:["transport_traffic_admin"],fields:[["name","text",true],["acronym","text"],["active","boolean"]]},
  {id:"vehicleTypes",modules:["transport_fleet"],fields:[["name","text",true],["category","text"],["seats","number"],["airConditioned","boolean"],["accessible","boolean"],["active","boolean"]]},
  {id:"vehicles",modules:["transport_fleet","maintenance"],fields:[["prefix","text",true],["vehicleTypeId","text"],["status","text"],["maintenanceDue","date"]]},
  {id:"employees",modules:["transport_staff"],fields:[["employeeCode","text",true],["name","text",true],["role","text"],["active","boolean"]]},
  {id:"scaleModels",modules:["transport_scheduling"],fields:[["name","text",true],["dayTypeCode","text"],["dayTypeName","text"],["validFrom","date"],["validTo","date"],["active","boolean"]]},
  {id:"shifts",modules:["transport_scheduling"],fields:[["serviceDate","date",true],["lineId","text"],["vehicleLabel","text"],["employeeName","text"],["role","text"],["status","text"],["departureTime","time"],["terminal","text"]]},
]);
export const TRANSPORT_SIMULATION_LIMIT=2000;
export function availableTransportSimulationDatasets(settings) {
  if(!settings.sectors?.includes("public_transport")||!settings.enabledModules?.includes("transport"))return [];
  return TRANSPORT_SIMULATION_DATASETS.filter(item=>item.modules.some(module=>settings.enabledModules.includes(module)));
}
export function transportSimulationRecord(dataset,raw,id) {
  const record={id};
  for(const [key,type] of dataset.fields){
    const value=raw?.[key];
    if(type==="boolean"&&typeof value==="boolean")record[key]=value;
    else if(type==="number"&&Number.isFinite(value))record[key]=value;
    else if(["text","date","time"].includes(type)&&typeof value==="string")record[key]=value.slice(0,200);
  }
  return record;
}
