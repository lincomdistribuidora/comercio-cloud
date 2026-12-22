const date = value => typeof value==="string"&&value.length<=40&&Number.isFinite(Date.parse(value))?new Date(value).toISOString():"";
const sha=value=>typeof value==="string"&&/^[a-f0-9]{40}$/.test(value)?value:"";
const version=value=>typeof value==="string"&&/^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(value)&&value.length<=80?value:"";
const token=value=>typeof value==="string"&&/^[\w.-]{1,150}$/.test(value)?value:"";
export function sanitizeFunctionsInventory(value) {
  if(value?.schema!==1||value.project!=="comercio-cloud"||value.region!=="southamerica-east1"||!date(value.generatedAt)||!Array.isArray(value.rows)||value.rows.length>250)throw new Error("Inventário de Functions inválido.");
  const branch=item=>{const clean={commit:sha(item?.commit),version:version(item?.version),date:date(item?.date)};if(!clean.commit||!clean.version||!clean.date)throw new Error("Referência Git inválida.");return clean;};
  const names=new Set();
  const rows=value.rows.map(item=>{
    const name=token(item?.name);
    if(!name||names.has(name)||!["current","pending","unknown","missing","outside-main"].includes(item.status))throw new Error("Function inválida ou duplicada.");
    names.add(name);
    const verified=item.verified===true && !!sha(item.deployedCommit) && !!version(item.deployedVersion) && !!date(item.updatedAt);
    const status=["current","pending"].includes(item.status)&&!verified?"unknown":item.status;
    return {name,status,devChanged:item.devChanged===true,updatedAt:date(item.updatedAt),revision:token(item.revision),state:token(item.state),runtime:token(item.runtime),verified,deployedCommit:verified?sha(item.deployedCommit):"",deployedVersion:verified?version(item.deployedVersion):""};
  });
  return {schema:1,project:value.project,region:value.region,generatedAt:date(value.generatedAt),dev:branch(value.dev),main:branch(value.main),rows};
}
