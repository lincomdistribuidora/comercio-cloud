import { studioDemoFrame, studioDemoSale } from "../domain/studioDemo.js";

// A deterministic canvas reconstruction of the existing Products and Seller PDV
// screen patterns. No offscreen login, DOM scraping or database access is needed.
// Both preview and video export call this renderer with the same scene and time.
const W=1200,H=550;
const moneyFormatter=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const money=cents=>moneyFormatter.format(cents/100);
const palettes={
  dark:{bg:"#131427",surface:"#15172c",header:"#101124",border:"#34364e",ink:"#f3f5fc",muted:"#a0abc0",field:"#101225",primary:"#9d59ed",soft:"#123a3d",accent:"#65dfb2",notice:"#0b4035",noticeInk:"#b9ffe4"},
  light:{bg:"#f6f7fb",surface:"#ffffff",header:"#ffffff",border:"#dce1ea",ink:"#182337",muted:"#637087",field:"#f8fafc",primary:"#7751c8",soft:"#d9f1ee",accent:"#08785d",notice:"#d8f4e7",noticeInk:"#075a42"},
};
function box(ctx,x,y,w,h,fill,stroke,r=9) {
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}
}
function label(ctx,value,x,y,color,size=15,weight=500,max=1050,align="left") {
  ctx.font=weight+" "+size+"px system-ui, sans-serif";ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline="middle";
  let text=String(value??"");
  if(ctx.measureText(text).width>max){
    while(text.length>1&&ctx.measureText(text+"…").width>max)text=text.slice(0,-1);
    text+="…";
  }
  ctx.fillText(text,x,y);
}
function line(ctx,x1,y1,x2,y2,color,width=1) {
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
}
function chevron(ctx,x,y,open,color) {
  line(ctx,x-5,y+(open?3:-3),x,y+(open?-3:3),color,1.6);line(ctx,x,y+(open?-3:3),x+5,y+(open?3:-3),color,1.6);
}
function button(ctx,p,text,x,y,w,h,active=true) {
  box(ctx,x,y,w,h,active?"#147d64":p.field,active?null:p.border,8);
  label(ctx,text,x+w/2,y+h/2,active?"#fff":p.muted,14,700,w-14,"center");
}
function field(ctx,p,name,value,x,y,w,highlight=false) {
  label(ctx,name,x,y,p.muted,12,600,w);
  box(ctx,x,y+13,w,34,p.field,highlight?"#32c4cc":p.border,6);
  label(ctx,value||"—",x+10,y+30,value?p.ink:p.muted,15,500,w-20);
}
function cardHeader(ctx,p,name,x,y,w,open) {
  box(ctx,x,y,w,45,p.surface,p.border,9);
  box(ctx,x+10,y+9,28,28,p.soft,null,6);
  line(ctx,x+19,y+19,x+29,y+19,p.accent,2);line(ctx,x+19,y+25,x+29,y+25,p.accent,2);
  label(ctx,name,x+49,y+23,p.ink,15,700,w-95);
  chevron(ctx,x+w-23,y+22,open,p.muted);
}
function header(ctx,p,company,seller) {
  box(ctx,0,0,W,H,p.bg,null,0);box(ctx,0,0,W,52,p.header,null,0);line(ctx,0,52,W,52,p.border);
  box(ctx,15,11,29,29,p.soft,p.border,8);label(ctx,"Ó",29.5,25,p.accent,18,800,22,"center");
  label(ctx,company||"Minha empresa",53,25,p.ink,17,700,205);
  label(ctx,seller?"› Tela de Venda":"› Administração",267,25,p.muted,13,500,180);
  box(ctx,660,14,105,25,p.soft,null,7);label(ctx,"Órbit por voz",712,26,p.accent,12,700,100,"center");
  box(ctx,775,14,70,25,p.field,p.border,7);label(ctx,"Online",810,26,p.accent,12,700,60,"center");
  box(ctx,856,14,330,25,p.notice,null,6);label(ctx,"SIMULAÇÃO • DADOS FICTÍCIOS",1021,26,p.noticeInk,12,700,315,"center");
}
function sidebar(ctx,p,current="Produtos") {
  box(ctx,0,53,202,H-53,p.header,null,0);line(ctx,202,53,202,H,p.border);
  label(ctx,"Menus dos segmentos",14,78,p.muted,12,600,185);
  const entries=["Visão geral","Comunicação","Produtos","Vendas","Estoque","Compras","Relatórios","Clientes","Fornecedores","Equipe e acessos","Caixa","Despesas"];
  if(!entries.includes(current))entries[2]=current;
  entries.forEach((name,i)=>{
    const y=96+i*34,active=name===current;
    if(active)box(ctx,10,y,182,30,p.primary,null,7);
    box(ctx,20,y+9,11,11,active?"#ffffff":p.border,null,3);
    label(ctx,name,42,y+15,active?"#ffffff":p.ink,13,active?700:500,142);
  });
}
function list(ctx,p,demo,{saved=false,edited=false}={}) {
  const x=220,y=155,w=960;
  cardHeader(ctx,p,"Listar produto",x,y,w,true);
  box(ctx,x,y+44,w,187,p.surface,p.border,8);
  field(ctx,p,"Pesquisar produto",demo.productName,x+17,y+65,390);
  label(ctx,"Categoria: "+demo.category,x+428,y+94,p.muted,13,500,280);
  const price=edited?demo.editedPriceCents:demo.priceCents;
  box(ctx,x+17,y+123,w-34,48,p.field,p.border,8);
  box(ctx,x+27,y+131,31,31,p.soft,null,6);label(ctx,"▣",x+42.5,y+147,p.accent,18,700,25,"center");
  label(ctx,demo.productName||"Produto",x+70,y+138,p.ink,15,700,285);
  label(ctx,demo.presentation+" · "+demo.category,x+70,y+157,p.muted,12,500,285);
  label(ctx,money(price),x+408,y+146,p.accent,15,700,170);
  label(ctx,"Estoque: "+demo.stock+" "+demo.unit,x+590,y+146,p.muted,13,600,170);
  button(ctx,p,"Editar",x+790,y+130,133,33,false);
  cardHeader(ctx,p,"Novo produto",x,y+243,w,false);
  if(saved){
    box(ctx,810,68,370,47,p.notice,null,9);label(ctx,edited?"Alterações registradas na simulação.":"Produto cadastrado na simulação.",827,91,p.noticeInk,14,700,335);
  }
}
function form(ctx,p,demo,{filled=1,editing=false,newPrice=false,focus=""}={}) {
  const x=220,y=155,w=960;
  cardHeader(ctx,p,"Listar produto",x,y,w,false);
  cardHeader(ctx,p,editing?"Editando produto":"Novo produto",x,y+56,w,true);
  box(ctx,x,y+101,w,284,p.surface,p.border,8);
  const show=(level,value)=>filled>=level?String(value):"";
  const name=filled<.34?demo.productName.slice(0,Math.floor(demo.productName.length*Math.min(1,filled/.34))):demo.productName;
  const cells=[
    ["Nome do produto",name],["Categoria / grupo",show(.40,demo.category)],["Tamanho / Apresentação",show(.46,demo.presentation)],
    ["Unidade-base",show(.52,demo.unit)],["Tipo de embalagem",show(.59,"Caixa")],["Unidades por embalagem",show(.65,demo.packSize)],
    ["Preço de venda",show(.77,money(newPrice?demo.editedPriceCents:demo.priceCents))],["Custo de compra",show(.86,money(demo.costCents))],["Estoque mínimo",show(.94,Math.min(3,demo.stock))],
  ];
  cells.forEach(([name,value],i)=>field(ctx,p,name,value,x+18+(i%3)*309,y+126+Math.floor(i/3)*63,288,focus===name));
  button(ctx,p,editing?"Salvar alterações":"Cadastrar produto",x+w-208,y+330,190,39,true);
}
function cursor(ctx,x,y,progress,shown) {
  if(!shown)return;
  const click=progress>=.19&&progress<=.38;
  const amount=Math.min(1,progress/.19);
  const px=x-72*(1-amount),py=y-35*(1-amount);
  if(click){
    ctx.beginPath();ctx.arc(px,py,8+30*((progress-.19)/.19),0,2*Math.PI);
    ctx.lineWidth=3;ctx.strokeStyle="#2ddbc6";ctx.stroke();
  }
  ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+6,py+24);ctx.lineTo(px+12,py+15);ctx.lineTo(px+22,py+14);ctx.closePath();ctx.fillStyle="#ffffff";ctx.fill();ctx.lineWidth=2;ctx.strokeStyle="#172b3d";ctx.stroke();
}
function products(ctx,p,demo,action,progress) {
  sidebar(ctx,p);
  label(ctx,"Produtos",220,82,p.ink,26,700,500);label(ctx,"Seu catálogo, organizado desde a primeira unidade.",220,116,p.muted,14,500,530);
  const x=220,w=960,y=155;
  const collapsed=()=>{cardHeader(ctx,p,"Listar produto",x,y,w,false);cardHeader(ctx,p,"Novo produto",x,y+56,w,false);};
  switch(action){
    case "openList": if(progress<.19)collapsed();else list(ctx,p,demo);return [1155,177];
    case "closeList": if(progress<.19)list(ctx,p,demo);else collapsed();return [1155,177];
    case "openNew": if(progress<.19)collapsed();else form(ctx,p,demo,{filled:0});return [1155,233];
    case "fillProduct": form(ctx,p,demo,{filled:Math.min(1,progress*1.2),focus:progress<.35?"Nome do produto":progress<.72?"Unidades por embalagem":"Preço de venda"});return progress<.35?[320,309]:progress<.72?[1000,372]:[320,435];
    case "saveProduct": if(progress<.19)form(ctx,p,demo);else list(ctx,p,demo,{saved:true});return [1070,505];
    case "openEdit": if(progress<.19)list(ctx,p,demo);else form(ctx,p,demo,{editing:true});return [1070,302];
    case "editPrice": form(ctx,p,demo,{editing:true,newPrice:progress>=.35,focus:"Preço de venda"});return [320,435];
    case "saveEdit": if(progress<.19)form(ctx,p,demo,{editing:true,newPrice:true});else list(ctx,p,demo,{saved:true,edited:true});return [1070,505];
    default:collapsed();return [1155,177];
  }
}
function customCard(ctx,p,demo,action,progress) {
  const page=demo.pageTitle||"Minha página",title=demo.cardTitle||"Detalhes";
  sidebar(ctx,p,page);
  label(ctx,page,220,82,p.ink,26,700,930);
  const open=action==="openCustom"?progress>=.19:action==="closeCustom"&&progress<.19;
  cardHeader(ctx,p,title,220,131,960,open);
  if(open){
    const lines=demo.cardContent.split("\n").filter(Boolean).slice(0,6);
    box(ctx,220,175,960,Math.max(80,lines.length*52+26),p.surface,p.border,8);
    lines.forEach((value,i)=>{
      box(ctx,237,188+i*52,926,45,p.field,p.border,7);
      label(ctx,value,255,210+i*52,p.ink,18,500,888);
    });
  }
  return [1155,153];
}
function seller(ctx,p,demo,action,progress) {
  const qty=action==="openSale"?0:action==="addItem"?Math.min(demo.quantity,Math.floor(progress*1.5*demo.quantity)):demo.quantity;
  const paid=action==="addPayment"&&progress>=.19||action==="confirmSale";
  const completed=action==="confirmSale"&&progress>=.19;
  const totals=studioDemoSale(demo,qty,paid);
  const paymentOpen=["choosePayment","addPayment","confirmSale"].includes(action);
  cardHeader(ctx,p,"Produtos para venda",14,68,675,true);
  box(ctx,14,113,675,301,p.surface,p.border,8);
  box(ctx,27,124,119,32,p.field,p.border,6);label(ctx,"Categoria ▾",39,140,p.muted,13,600,100);
  box(ctx,154,124,178,32,p.field,p.border,6);label(ctx,"Nome (A–Z) ▾",165,140,p.muted,13,600,157);
  box(ctx,27,166,112,29,p.soft,p.border,6);label(ctx,"Todos · 1",40,181,p.accent,13,600,90);
  label(ctx,demo.category,155,181,p.muted,13,500,350);
  box(ctx,27,207,222,188,p.field,p.accent,10);
  label(ctx,demo.productName||"Produto",40,225,p.ink,16,700,194);
  label(ctx,demo.presentation,40,248,p.muted,12,500,193);
  label(ctx,"Estoque "+totals.stock+" "+demo.unit,40,271,p.muted,13,500,190);
  label(ctx,money(demo.priceCents),40,294,p.accent,18,700,190);
  label(ctx,"Qtd. "+qty,40,328,p.muted,14,600,92);
  button(ctx,p,"−",143,309,43,37,false);button(ctx,p,"+",194,309,42,37,true);
  button(ctx,p,"+ Embalagem ("+demo.packSize+")",40,355,196,30,false);
  label(ctx,"Nova venda",705,78,p.ink,19,700,370);
  cardHeader(ctx,p,"Itens da venda ("+(qty?1:0)+")",705,99,480,true);
  box(ctx,705,144,480,77,p.surface,p.border,8);
  label(ctx,qty?demo.productName:"Selecione produtos para iniciar.",719,160,p.ink,15,700,345);
  if(qty){label(ctx,qty+" × "+money(demo.priceCents),719,187,p.muted,14,500,260);label(ctx,money(totals.total),1172,187,p.accent,15,700,155,"right");}
  cardHeader(ctx,p,"Pagamentos ("+(paid?1:0)+")",705,233,480,true);
  box(ctx,705,277,480,137,p.surface,p.border,8);
  field(ctx,p,"Recebimento",paymentOpen?demo.payment:"Pix",719,296,221,action==="choosePayment");
  field(ctx,p,"Valor recebido",paymentOpen?money(totals.total):"",952,296,219,action==="choosePayment");
  button(ctx,p,paid?"Pagamento adicionado":"Adicionar pagamento",719,363,452,36,paymentOpen);
  ["TOTAL","TOTAL PAGO","RESTANTE"].forEach((name,i)=>{
    const x=14+i*395,values=[totals.total,totals.paid,totals.remaining];
    box(ctx,x,429,387,51,p.surface,i===2?p.accent:p.border,9);
    label(ctx,name,x+12,443,p.muted,11,700,350);label(ctx,money(values[i]),x+12,463,i===2?p.accent:p.ink,18,700,350);
  });
  button(ctx,p,"Confirmar e registrar venda",14,491,1171,43,paid);
  if(completed){box(ctx,733,63,452,38,p.notice,null,8);label(ctx,"Venda registrada na simulação · "+money(totals.total),750,81,p.noticeInk,14,700,420);}
  if(action==="addItem")return [216,327];
  if(action==="choosePayment")return [1061,329];
  if(action==="addPayment")return [942,380];
  if(action==="confirmSale")return [600,513];
  return [123,182];
}
export function drawStudioDemo(ctx,project,demo,seconds,x,y,width,height) {
  if(!demo)return;
  const p=palettes[demo.theme]||palettes.dark,frame=studioDemoFrame(demo,seconds);
  const scale=Math.min(width/W,height/H);
  ctx.save();ctx.translate(x+(width-W*scale)/2,y+(height-H*scale)/2);ctx.scale(scale,scale);
  const sale=["openSale","addItem","choosePayment","addPayment","confirmSale"].includes(frame.action);
  header(ctx,p,project.company,sale);
  const custom=["customClosed","openCustom","closeCustom"].includes(frame.action);
  const editedPrice=(sale&&(frame.editedBefore||demo.salePrice==="edited"))||(!sale&&frame.editedBefore&&["openList","closeList","openEdit","editPrice","saveEdit"].includes(frame.action));
  const visibleData=editedPrice?{...demo,priceCents:demo.editedPriceCents}:demo;
  const pointer=sale?seller(ctx,p,visibleData,frame.action,frame.progress):custom?customCard(ctx,p,demo,frame.action,frame.progress):products(ctx,p,visibleData,frame.action,frame.progress);
  cursor(ctx,...pointer,frame.progress,demo.cursor);
  ctx.restore();
}
