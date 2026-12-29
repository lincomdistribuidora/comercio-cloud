// Demonstrations are authored screen states, not commands against the application.
// The data is local, serializable and independent of tenant data, Auth or Firebase.
export const MAX_DEMO_STEPS = 24;
export const MAX_DEMO_SECONDS = 180;
export const MIN_DEMO_STEP_SECONDS = 1;
export const DEMO_ACTIONS = {
  customClosed: { label: "Página personalizada · card recolhido", text: "Nesta tela, encontramos as opções que precisamos.", seconds: 4 },
  openCustom: { label: "Expandir card personalizado", text: "Abra o card para conferir as informações.", seconds: 6 },
  closeCustom: { label: "Recolher card personalizado", text: "Recolha o card quando terminar a consulta.", seconds: 4 },
  productsClosed: { label: "Produtos · cards recolhidos", text: "Na página Produtos, você encontra o catálogo e o cadastro.", seconds: 4 },
  openList: { label: "Expandir Listar produto", text: "Abra a lista para consultar os produtos cadastrados.", seconds: 5 },
  closeList: { label: "Recolher Listar produto", text: "Recolha o card para liberar espaço.", seconds: 4 },
  openNew: { label: "Expandir Novo produto", text: "Abra Novo produto para iniciar o cadastro.", seconds: 4 },
  fillProduct: { label: "Preencher cadastro de produto", text: "Preencha o nome, categoria, apresentação, embalagem e preços.", seconds: 9 },
  saveProduct: { label: "Salvar cadastro de produto", text: "Confira os dados e confirme o cadastro.", seconds: 5 },
  openEdit: { label: "Abrir edição de produto", text: "Na lista, escolha o produto que deseja editar.", seconds: 5 },
  editPrice: { label: "Alterar preço de venda", text: "Ajuste o preço de venda conforme necessário.", seconds: 6 },
  saveEdit: { label: "Salvar alterações de produto", text: "Salve as mudanças para atualizar o catálogo.", seconds: 5 },
  openSale: { label: "Abrir tela de venda", text: "No perfil do vendedor, escolha um produto disponível.", seconds: 5 },
  addItem: { label: "Adicionar produto ao carrinho", text: "Informe a quantidade. O total é calculado automaticamente.", seconds: 7 },
  choosePayment: { label: "Selecionar recebimento e valor", text: "Escolha a forma de pagamento e confira o valor recebido.", seconds: 6 },
  addPayment: { label: "Adicionar pagamento", text: "Registre o pagamento e verifique se o restante está zerado.", seconds: 5 },
  confirmSale: { label: "Confirmar venda", text: "Confirme e registre a venda.", seconds: 5 },
};
export const DEMO_TEMPLATES = {
  custom: { label: "Página e card personalizados", actions: ["customClosed","openCustom","closeCustom"] },
  cards: { label: "Apresentação · abrir e recolher cards", actions: ["productsClosed","openList","closeList","openNew"] },
  create: { label: "Cadastro de produto", actions: ["productsClosed","openNew","fillProduct","saveProduct"] },
  edit: { label: "Edição de produto", actions: ["openList","openEdit","editPrice","saveEdit"] },
  sale: { label: "Venda no perfil de vendedor", actions: ["openSale","addItem","choosePayment","addPayment","confirmSale"] },
};
export const DEMO_PAYMENTS = ["Pix","Dinheiro","Cartão de crédito","Cartão de débito"];
const round = number => Math.round(number*10)/10;
const numeric = (raw,min,max,fallback) => raw == null || raw === "" || !Number.isFinite(Number(raw)) ? fallback : Math.max(min,Math.min(max,Number(raw)));
const integer = (raw,min,max,fallback) => Math.round(numeric(raw,min,max,fallback));
const string = (value,fallback,limit) => String(value??fallback).slice(0,limit);
export function makeDemoStep(action = "productsClosed") {
  const key=Object.hasOwn(DEMO_ACTIONS,action)?action:"productsClosed", model=DEMO_ACTIONS[key];
  return {id:crypto.randomUUID(),action:key,seconds:model.seconds,text:model.text};
}
export function makeStudioDemo(template = "create") {
  const key=Object.hasOwn(DEMO_TEMPLATES,template)?template:"create";
  return {template:key,theme:"dark",cursor:true,pageTitle:"Minha página",cardTitle:"Detalhes",cardContent:"Informação 1\nInformação 2",productName:"Coca-Cola",category:"Bebidas",presentation:"2 L",
    unit:"un",packSize:6,priceCents:600,editedPriceCents:700,costCents:450,stock:24,quantity:2,payment:"Pix",salePrice:"auto",
    steps:DEMO_TEMPLATES[key].actions.map(makeDemoStep)};
}
export function normalizeStudioDemo(raw) {
  if (!raw || typeof raw!=="object" || Array.isArray(raw)) return makeStudioDemo();
  const template=Object.hasOwn(DEMO_TEMPLATES,raw.template)?raw.template:"create";
  const source=Array.isArray(raw.steps)&&raw.steps.length?raw.steps.slice(0,MAX_DEMO_STEPS):DEMO_TEMPLATES[template].actions.map(makeDemoStep);
  let available=MAX_DEMO_SECONDS;const seen=new Set();
  const steps=source.map((item,index)=>{
    const action=Object.hasOwn(DEMO_ACTIONS,item?.action)?item.action:"productsClosed";
    let id=typeof item?.id==="string"&&/^[\w-]{1,80}$/.test(item.id)&&!seen.has(item.id)?item.id:crypto.randomUUID();
    if(seen.has(id))id=crypto.randomUUID();seen.add(id);
    const max=round(available-(source.length-index-1)*MIN_DEMO_STEP_SECONDS);
    const seconds=round(numeric(item?.seconds,MIN_DEMO_STEP_SECONDS,max,Math.min(max,DEMO_ACTIONS[action].seconds)));
    available=round(available-seconds);
    return {id,action,seconds,text:string(item?.text,DEMO_ACTIONS[action].text,250)};
  });
  const stock=integer(raw.stock,1,9999,24);
  return {template,theme:raw.theme==="light"?"light":"dark",cursor:raw.cursor!==false,
    pageTitle:string(raw.pageTitle,"Minha página",65),cardTitle:string(raw.cardTitle,"Detalhes",65),cardContent:string(raw.cardContent,"Informação 1\nInformação 2",360),
    productName:string(raw.productName,"Coca-Cola",60),category:string(raw.category,"Bebidas",40),
    presentation:string(raw.presentation,"2 L",32),unit:string(raw.unit,"un",12),packSize:integer(raw.packSize,1,999,6),
    priceCents:integer(raw.priceCents,1,999999,600),editedPriceCents:integer(raw.editedPriceCents,1,999999,700),
    costCents:integer(raw.costCents,0,999999,450),stock,quantity:integer(raw.quantity,1,stock,Math.min(stock,2)),
    payment:DEMO_PAYMENTS.includes(raw.payment)?raw.payment:"Pix",salePrice:raw.salePrice==="edited"?"edited":"auto",steps};
}
export function studioDemoDuration(demo) {
  return round((demo?.steps||[]).reduce((sum,step)=>sum+step.seconds,0));
}
export function studioDemoSegments(demo) {
  let start=0;
  return (demo?.steps||[]).map(step=>{
    const segment={...step,start,end:round(start+step.seconds)};start=segment.end;return segment;
  });
}
// Seeking, preview and export choose exactly the same state from a timestamp.
// Each state is complete, so reordering steps and jumping between them is safe.
export function studioDemoFrame(demo, elapsed) {
  const segments=studioDemoSegments(demo);
  const time=Math.max(0,Number.isFinite(elapsed)?elapsed:0);
  const step=segments.find(item=>time<item.end)||segments.at(-1);
  if(!step)return {action:"productsClosed",progress:1,index:0};
  const index=segments.indexOf(step);
  const previousSave=segments.slice(0,index).findLast(item=>item.action==="saveEdit"||item.action==="saveProduct");
  return {action:step.action,progress:Math.max(0,Math.min(1,(time-step.start)/step.seconds)),index,editedBefore:previousSave?.action==="saveEdit"};
}
export function studioDemoCues(demo) {
  return studioDemoSegments(demo).filter(step=>step.text.trim()).map(step=>({id:"demo-"+step.id,start:step.start,end:step.end,text:step.text}));
}
export function studioDemoSale(demo, quantity=demo.quantity, paid=false) {
  const amount=integer(quantity,0,demo.stock,0),total=amount*demo.priceCents;
  return {quantity:amount,stock:demo.stock-amount,total,paid:paid?total:0,remaining:paid?0:total};
}
