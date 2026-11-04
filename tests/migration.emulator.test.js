import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const requireFunctions=createRequire(new URL('../functions/package.json',import.meta.url));
test('migração em Firestore real emulado: concorrência, trava, retomada e isolamento', {skip:!process.env.FIRESTORE_EMULATOR_HOST}, async()=>{
  process.env.GCLOUD_PROJECT='demo-orbita';
  const backend=await import('../functions/src/index.js');
  const db=requireFunctions('firebase-admin/firestore').getFirestore();
  const auth={uid:'migration-owner',token:{name:'Dono'}};
  const run=(action,payload,tenantId,who=auth)=>backend.command.run({auth:who,data:{action,payload,tenantId}});
  const tid=await run('onboard',{name:'Migração teste'});
  const input={format:'orbita-legacy-v1',sourceProjectId:'distribuidora-play-boy',
    produtos:Array.from({length:60},(_,i)=>({id:'p'+i,nome:'Produto '+i,valorVenda:10,quantidadeEstoque:4})),
    clientes:[{id:'c',nome:'Cliente',saldo:-50}],vendas:[{id:'v',clienteId:'c',produtos:[{produtoId:'p0',nome:'Produto 0',quantidade:1,valorUnitario:10}],valor:10,criadoEm:'2026-11-01T12:00:00Z',pagamentos:[]}]};
  await assert.rejects(run('importCompany',{input},tid,{uid:'outsider',token:{}}),{code:'permission-denied'});
  const first=await run('importCompany',{input},tid);
  assert.equal(first.completed,false);
  await assert.rejects(run('customer',{name:'Bloqueado'},tid),{code:'failed-precondition'});
  await assert.rejects(run('importCompany',{input:{...input,exportedAt:'different'}},tid),{code:'failed-precondition'});
  const results=await Promise.all([run('importCompany',{input},tid),run('importCompany',{input},tid)]);
  assert(results.every(r=>r.completed));
  const read=await backend.workspace.run({auth,data:{tenantId:tid}});
  assert.equal(read.products.length,60);
  assert(read.products.every(p=>p.stock===4));
  assert.equal(read.customerLedger[0].amount,-5000);
  assert.equal(read.sales[0].historical,true);
  assert.equal(read.entries.length,0);
  assert.equal(read.settings.legacyMigration.status,'completed');
  const products=await db.collection(`tenants/${tid}/products`).get();
  assert.equal(products.size,60);
  assert.equal((await run('importCompany',{input},tid)).alreadyImported,true);
  await run('customer',{name:'Após migração'},tid);
  await db.terminate();
});
