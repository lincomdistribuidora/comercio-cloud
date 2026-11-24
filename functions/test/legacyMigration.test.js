import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importCompany, migrationPlan } from '../src/legacyMigration.js';
import { MemoryFirestore } from './memoryFirestore.js';
const input = (n = 1) => ({
  format: 'orbita-legacy-v1', sourceProjectId: 'distribuidora-play-boy',
  produtos: Array.from({length:n}, (_,i) => ({id:'p'+i,nome:'Produto '+i,valorVenda:5,valorCusto:2,quantidadeEstoque:10})),
  clientes: [{id:'c1',nome:'Cliente',saldo:-12.5}],
  vendas: [{id:'s1',clienteId:'c1',cliente:{nome:'Cliente'},produtos:[{produtoId:'p0',nome:'Produto 0',quantidade:2,valorUnitario:5}],valor:10,pagamentos:[{forma:'Pix',valor:10}],criadoEm:'2026-11-01T12:00:00.000Z'}],
});
const meter = () => ({firestoreReads:0,firestoreWrites:0});
function setup() {
  const db = new MemoryFirestore();
  db.seed('tenants/shop',{ownerUid:'owner',currency:'BRL'});
  db.seed('tenants/shop/members/owner',{role:'owner',active:true});
  const run = (data, uid='owner') => importCompany(db, {auth:{uid},data:{tenantId:'shop',payload:{input:data}}},meter());
  return {db,run};
}
test('importa snapshot, mantém vínculos e não reaplica venda em estoque/saldo/caixa', async () => {
  const {db,run}=setup();
  const result = await run(input());
  assert.equal(result.completed,true);
  const rows = name => [...db.docs].filter(([p])=>p.startsWith('tenants/shop/'+name+'/')).map(([,d])=>d);
  assert.equal(rows('products')[0].stock,10);
  assert.equal(rows('movements').length,1);
  assert.equal(rows('customerLedger')[0].amount,-1250);
  assert.equal(rows('sales')[0].historical,true);
  assert.equal(rows('sales')[0].outstanding,0);
  assert.match(rows('sales')[0].customerId,/^legacy-/);
  assert.match(rows('sales')[0].items[0].productId,/^legacy-/);
  assert.equal(rows('entries').length,0);
  assert.equal(rows('imports').length,1);
  const count=db.docs.size;
  assert.equal((await run(input())).alreadyImported,true);
  assert.equal(db.docs.size,count);
});
test('lotes retomam por cursor e concorrência não duplica nem sobrescreve',async()=>{
  const {db,run}=setup(), file=input(120);
  const first=await run(file);
  assert.equal(first.completed,false);
  assert.equal(first.processed,100);
  await assert.rejects(run(input(121)),/mesmo arquivo/);
  const results=await Promise.all([run(file),run(file)]);
  assert.equal(Math.max(...results.map(r=>r.processed)),243);
  let last=await run(file);
  assert.equal(last.completed,true);
  assert.equal([...db.docs.keys()].filter(p=>p.startsWith('tenants/shop/products/')).length,120);
  assert.equal([...db.docs.keys()].filter(p=>p.startsWith('tenants/shop/imports/')).length,1);
});
test('nega destino com dados e usuário sem propriedade sem gravar',async()=>{
  const {db,run}=setup();
  await assert.rejects(run(input(),'other'),{code:'permission-denied'});
  db.seed('tenants/shop/products/existing',{stock:7});
  const size=db.docs.size;
  await assert.rejects(run(input()),/estabelecimento novo/);
  assert.equal(db.docs.size,size);
});
test('valida arquivo inteiro antes do lote inicial, inclusive erro no último registro',async()=>{
  const {db,run}=setup(), file=input(120);
  file.produtos.at(-1).valorVenda=-10;
  await assert.rejects(run(file),{code:'invalid-argument'});
  assert.equal(db.docs.size,2);
  await assert.rejects(run({...input(),sourceProjectId:'other'}),/projeto/);
  assert.throws(()=>migrationPlan({...input(),clientes:[{id:'c1',nome:'Cliente',saldo:0,endereco:{rua:'x'.repeat(210*1024)}}]}),/200 KB/);
});
test('relê autorização e rejeita moeda diferente antes de gravar',async()=>{
  const {db,run}=setup();
  db.seed('tenants/shop',{ownerUid:'someone-else',currency:'BRL'});
  await assert.rejects(run(input()),{code:'permission-denied'});
  db.seed('tenants/shop',{ownerUid:'owner',currency:'USD'});
  await assert.rejects(run(input()),/BRL/);
});
