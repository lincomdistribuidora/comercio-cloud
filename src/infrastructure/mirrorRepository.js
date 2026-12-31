import { createDemoRepository } from "./demoRepository.js";
import { memoryStorage, mirrorSnapshot, mirrorState, mirrorData, mutateMirrorData } from "./mirrorSession.js";
import { can, PERMISSIONS } from "../domain/policy.js";
import { cashAvailability, cashRequired } from "../../functions/src/domain/cashPolicy.js";

const demo=createDemoRepository(memoryStorage);
const commands=new Set(["archiveEstablishment","onboard","createEstablishment","deleteItem","unarchiveItem","supplierOffer","stockReceipt","product","inventoryCount","movement","sale","saleCancel","approve","appendSale","customerPayment","customerAdjustment","employee","propertyNews","property","propertyAttachment","propertyScene","propertyTour","financeSupplier","entry","settle","menuSave","menuDelete","websiteSettings","stockPolicy","companyLogo","settings","productIcons","customer","supplier","customerSaleAccess","customerStage","customerInteraction"]);
const localExtra=new Set(["employee","productCategories","cashPolicy","barbershopSettings","serviceVisit","appointmentCreate","appointmentCancel","loyaltyVisit","loyaltyRedeem","propertyRoom"]);
const ownerOr=permission=>can(mirrorSnapshot().membership.member,permission);
function localCommand(action,p){
  return mutateMirrorData(d=>{
    const id=()=>crypto.randomUUID();
    const need=permission=>{if(!ownerOr(permission))throw Error("Sem permissão neste perfil.");};
    if(action==="employee"){
      need("employees.manage");
      if(!String(p.name||"").trim()||!Array.isArray(p.permissions)||p.permissions.some(x=>!PERMISSIONS.includes(x)))throw Error("Confira o nome e as permissões do perfil.");
      const row=d.employees.find(e=>e.uid===p.uid);
      if(p.uid&&!row)throw Error("Funcionário não encontrado na cópia.");
      const uid=row?.uid||id();
      const fields={name:String(p.name).trim(),email:String(p.email||"").trim(),phone:String(p.phone||"").trim(),role:p.role,permissions:[...p.permissions],salary:p.salary||0,voucherEnabled:p.voucherEnabled===true,voucherLimit:p.voucherLimit||0,settlementFrequency:p.settlementFrequency,active:p.active===true};
      if(row)Object.assign(row,fields);
      else d.employees.unshift({...fields,uid,id:uid});
    }
    else if(action==="productCategories"){need("products.write");d.settings.productCategories=structuredClone(p.categories||[]);}
    else if(action==="cashPolicy"){need("finance.manage");d.settings.cashRegisterRequired=p.cashRegisterRequired===true;}
    else if(action==="barbershopSettings"){need("website.manage");d.settings.barbershop=structuredClone(p.settings||p);}
    else if(action==="appointmentCancel"){const r=d.appointments.find(r=>r.id===p.id);if(!r)throw Error("Agendamento não encontrado.");r.status="canceled";}
    else if(action==="serviceVisit"||action==="appointmentCreate"||action==="loyaltyVisit"||action==="loyaltyRedeem"){
      need("sales.create");
      const collection=action==="serviceVisit"?"serviceVisits":action==="appointmentCreate"?"appointments":"loyaltyVisits";
      d[collection].unshift({...structuredClone(p),id:id(),date:p.date||new Date().toISOString(),status:action==="appointmentCreate"?"scheduled":undefined});
    }else if(action==="propertyRoom"){need("properties.manage");const property=d.properties.find(r=>r.id===p.propertyId);if(!property)throw Error("Imóvel não encontrado.");property.rooms=[...(property.rooms||[]),{...structuredClone(p),id:p.id||id()}];}
    return {ok:true};
  });
}
export const mirrorRepository={
  ...demo,
  currentUid:()=>mirrorSnapshot().user.uid,
  async command(tenantId,action,payload={}){
    const {membership}=mirrorSnapshot();
    const state=mirrorState();
    if(tenantId&&!state.memberships.some(m=>m.id===tenantId))throw Error("Estabelecimento fora da cópia.");
    if(action==="sale"&&membership.member.role!=="owner"&&cashRequired(mirrorData().settings)&&!(mirrorSnapshot().special.cash===undefined?mirrorData().settings.cashRegisterStatus?.open:cashAvailability(mirrorSnapshot().special.cash,new Date()).open))
      throw Error("Caixa fechado na simulação.");
    if(localExtra.has(action))return localCommand(action,payload);
    if(!commands.has(action)&&!action.startsWith("table"))throw Error("Esta ação externa ou ainda não reproduzida está desativada no espelho.");
    return demo.command(tenantId||membership.id,action,payload,true);
  },
  async read(tenantId,member,page){
    const result=await demo.read(tenantId,member,page);
    const special=mirrorSnapshot().special;
    if(special.cash!==undefined)result.settings.cashRegisterStatus={...cashAvailability(special.cash,new Date()),policyVersion:result.settings.cashPolicyVersion||0};
    return result;
  },
  async fetchWorkspace(tenantId){return this.read(tenantId);},
  async employeePassword(){throw Error("Credenciais reais não são reproduzidas.");},
  async resetPassword(){throw Error("Credenciais reais não são reproduzidas.");},
  async reset(){throw Error("Use Restaurar cópia inicial no painel de simulação.");},
  async logout(){window.parent.postMessage({type:"orbita-mirror-exit",nonce:window.name},location.origin);},
};
