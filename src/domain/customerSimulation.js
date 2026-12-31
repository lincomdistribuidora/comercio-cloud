// Local-only projection. No repository, storage, queue or Firebase imports.
export function simulationProductUpdate(products, product) {
  if (!product || typeof product.id !== "string" || !product.name?.trim() ||
      !Number.isSafeInteger(product.price) || product.price < 0 ||
      !Number.isSafeInteger(product.stock)) throw Error("Confira os dados do produto.");
  return products.some(p => p.id === product.id)
    ? products.map(p => p.id === product.id ? { ...p, ...product } : p)
    : [...products, { unit:"un", packSize:1, archived:false, ...product }];
}
export function simulationProductDelete(products,id) {
  return products.filter(p => p.id !== id);
}
export function simulationSale(products, payload, settings) {
  if (!Array.isArray(payload?.items) || !payload.items.length) throw Error("Venda sem itens.");
  const quantities = new Map();
  for (const item of payload.items) {
    if (!item.productId) continue; // Services don't change product stock.
    const product = products.find(p => p.id === item.productId && !p.archived);
    if (!product || !Number.isSafeInteger(item.quantity) || item.quantity < 1) throw Error("Produto inválido.");
    const units = item.quantity * (item.pack === "package" ? product.packSize : 1);
    if (!Number.isSafeInteger(units) || units < 1) throw Error("Quantidade inválida.");
    quantities.set(product.id, (quantities.get(product.id)||0)+units);
  }
  return products.map(product => {
    if (!quantities.has(product.id)) return product;
    const stock = Number(product.stock) - quantities.get(product.id);
    if (!Number.isSafeInteger(stock) || (!settings.allowNegativeStock && stock < 0)) throw Error("Estoque insuficiente.");
    return { ...product, stock };
  });
}

// Cadastro estritamente local, com esquema projetado e conhecido da simulação.
export function simulationRecordUpdate(rows,draft,dataset) {
  if(!draft||typeof draft.id!=="string"||!dataset?.fields)throw Error("Registro inválido.");
  const record={id:draft.id};
  for(const [key,type,required] of dataset.fields){
    const value=draft[key];
    if(value===undefined||value===""){
      if(required)throw Error("Preencha os campos obrigatórios.");
      if(value==="")record[key]="";
      continue;
    }
    if(type==="boolean"){
      if(typeof value!=="boolean")throw Error("Valor inválido.");
    }else if(type==="number"){
      if(!Number.isFinite(value)||value<0)throw Error("Número inválido.");
    }else{
      if(typeof value!=="string"||value.length>200||(required&&!value.trim())||
        (type==="date"&&!/^\d{4}-\d{2}-\d{2}$/.test(value))||
        (type==="time"&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)))throw Error("Confira os campos do registro.");
    }
    record[key]=value;
  }
  return rows.some(row=>row.id===record.id)?rows.map(row=>row.id===record.id?record:row):[...rows,record];
}

// Espelho operacional: estado efêmero, sem identidade de estabelecimento,
// armazenamento ou adaptadores de rede. Ações desconhecidas falham fechadas.
export function mirrorWorkspace(snapshot) {
  return {settings:structuredClone(snapshot.settings), products:snapshot.products.map(({imageId:_image,imageSource:_source,...row})=>{
    void _image;void _source;return {...structuredClone(row),cost:0};
  }), movements:[],sales:[],customers:[]};
}
export function mirrorCommand(state,member,action,payload,createId,now) {
  const moduleFor={product:"products",productIcons:"products",productCategories:"products",deleteItem:"products",unarchiveItem:"products",movement:"stock",inventoryCount:"stock",stockPolicy:"stock",sale:"sales"};
  if(!moduleFor[action]||!state.settings.enabledModules.includes(moduleFor[action])||
    (member.role!=="owner"&&(member.role!=="seller"||action!=="sale"||!member.permissions?.includes("sales.create"))))
    throw Error("Ação indisponível no perfil de simulação.");
  const p=payload||{},settings=state.settings;
  switch(action){
    case "product": {
      const old=state.products.find(row=>row.id===p.id);
      if(p.id&&!old)throw Error("Produto ausente na cópia.");
      if(old?.archived||old&&p.openingInventory)throw Error("Cadastro inválido.");
      const stock=p.openingInventory?.counted??old?.stock??0;
      if(p.openingInventory&&(!settings.enabledModules.includes("stock")||!Number.isSafeInteger(stock)||stock<0))throw Error("Inventário inicial inválido.");
      const allowed=["name","sku","category","description","invoiceName","namingMode","barcode","variant","productFamily","productIcon","productColor","unit","packName","packSize","price","cost","minStock","paymentPrices","discountEnabled"];
      const draft={...old,...Object.fromEntries(allowed.filter(k=>Object.hasOwn(p,k)).map(k=>[k,p[k]])),id:old?.id||createId(),stock};
      const products=simulationProductUpdate(state.products,draft);
      return {...state,products};
    }
    case "deleteItem":case "unarchiveItem":
      if(p.collection!=="products"||!state.products.some(row=>row.id===p.id))throw Error("Cadastro inválido.");
      return {...state,products:state.products.map(row=>row.id===p.id?{...row,archived:action==="deleteItem"}:row)};
    case "stockPolicy":return {...state,settings:{...settings,allowNegativeStock:p.allowNegativeStock===true}};
    case "productIcons":return {...state,settings:{...settings,productIcons:structuredClone(p.icons||[])}};
    case "productCategories":return {...state,settings:{...settings,productCategories:structuredClone(p.categories||[])}};
    case "movement":case "inventoryCount":{
      const product=state.products.find(row=>row.id===p.productId&&!row.archived);
      if(!product)throw Error("Produto ausente na cópia.");
      if(action==="movement"&&(!Number.isSafeInteger(p.quantity)||p.quantity<1||!["unit","package"].includes(p.pack)))throw Error("Confira a quantidade.");
      const counted=action==="inventoryCount"?p.counted:product.stock+Number(p.quantity)*(p.pack==="package"?product.packSize:1);
      if(!Number.isSafeInteger(counted)||counted<0&&!settings.allowNegativeStock||action==="inventoryCount"&&(p.expectedStock!==product.stock||counted<0))throw Error("Confira a quantidade.");
      return {...state,products:state.products.map(row=>row.id===product.id?{...row,stock:counted}:row),
        movements:[{id:createId(),productId:product.id,product:product.name,delta:counted-product.stock,stockBefore:product.stock,stockAfter:counted,reason:p.reason,date:now,kind:action==="inventoryCount"?"count":"entry"},...state.movements]};
    }
    case "sale":{
      if(settings.cashRegisterRequired&&settings.cashRegisterStatus?.open!==true)throw Error("Caixa fechado na cópia.");
      const validatedProducts=simulationSale(state.products,p,settings);
      const pending=settings.salePolicy==="approval"&&member.role!=="owner"&&!member.permissions?.includes("sales.approve");
      return {...state,products:pending?state.products:validatedProducts,sales:[{id:createId(),items:structuredClone(p.items),status:pending?"pending":"completed",date:now},...state.sales]};
    }
    default:throw Error("Ação não suportada.");
  }
}
