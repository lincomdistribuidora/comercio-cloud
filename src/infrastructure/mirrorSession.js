// Runs before Firebase initialization. A marked frame never initializes the real
// adapter, even if an application link navigates away from mirror.html.
export const isMirror=typeof window!=="undefined"&&(window.location?.pathname?.endsWith("/mirror.html")||(window.name||"").startsWith("orbita-mirror-"));
const dataStore=new Map();
export const memoryStorage={
  get length(){return dataStore.size;},
  key:i=>[...dataStore.keys()][i]??null,
  getItem:k=>dataStore.get(String(k))??null,
  setItem:(k,v)=>{dataStore.set(String(k),String(v));},
  removeItem:k=>{dataStore.delete(String(k));},
  clear:()=>{dataStore.clear();},
};
let snapshot=null;
export function initializeMirror(value){
  if(!isMirror||value?.format!=="orbita-workspace-mirror-v1"||!value.membership?.id?.startsWith("mirror_")||value.user?.platformAdmin!==false)throw Error("Cópia de simulação inválida.");
  snapshot=structuredClone(value);
  const {membership,user,data}=snapshot;
  const collections=["products","properties","employees","sales","movements","entries","customers","suppliers","tables","menus","receipts","customerLedger","employeeLedger","serviceVisits","loyaltyVisits","appointments","audit"];
  for(const name of collections)data[name]??=[];
  memoryStorage.setItem("orbita-demo-v1",JSON.stringify({user,credentials:{},schemaVersion:3,memberships:[membership],data:{[membership.id]:data},subscriptions:{[membership.member.uid]:{plan:membership.plan}}}));
}
export function mirrorSnapshot(){if(!snapshot)throw Error("Abra a cópia a partir da administração.");return snapshot;}
export function mirrorState(){return JSON.parse(memoryStorage.getItem("orbita-demo-v1"));}
export function writeMirrorState(state){memoryStorage.setItem("orbita-demo-v1",JSON.stringify(state));}
export function mirrorData(){const s=mirrorState();return s.data[mirrorSnapshot().membership.id];}
export function mutateMirrorData(fn){
  const s=mirrorState(),d=s.data[mirrorSnapshot().membership.id];const result=fn(d,s);
  s.revision=(s.revision||0)+1;writeMirrorState(s);return result;
}
