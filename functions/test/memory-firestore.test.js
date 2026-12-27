import test from "node:test";
import assert from "node:assert/strict";
import { MemoryFirestore } from "./memoryFirestore.js";

// Contrato público usado pelo FieldPath do Admin SDK, sem depender de conexão.
class FieldPath {
  constructor(field) {this.field=field;}
  static documentId() {return new FieldPath("__name__");}
  isEqual(other) {return this.field===other.field;}
}

test("ordenação pelo ID não elimina produtos que não possuem um campo __name__",async()=>{
  const db=new MemoryFirestore(),collection=db.collection("tenants/a/products");
  for(let i=0;i<13;i++)db.seed("tenants/a/products/p"+String(i).padStart(2,"0"),{name:"Produto "+i,stock:i});
  const first=await collection.orderBy(FieldPath.documentId()).get();
  assert.equal(first.size,13);
  assert.equal(first.docs[0].id,"p00");
  const descending=await collection.orderBy(FieldPath.documentId(),"desc").limit(2).get();
  assert.deepEqual(descending.docs.map(doc=>doc.id),["p12","p11"]);
});
test("cursor por ID atravessa lotes de 1.000 sem repetir documentos",async()=>{
  const db=new MemoryFirestore(),collection=db.collection("tenants/a/products");
  for(let i=0;i<1001;i++)db.seed("tenants/a/products/p"+String(i).padStart(4,"0"),{stock:i});
  const first=await collection.orderBy(FieldPath.documentId()).limit(1000).get();
  const second=await collection.orderBy(FieldPath.documentId()).startAfter(first.docs.at(-1).id).limit(1000).get();
  assert.equal(first.size,1000);
  assert.deepEqual(second.docs.map(doc=>doc.id),["p1000"]);
  assert.equal((await collection.orderBy(FieldPath.documentId()).startAfter("p1000").get()).size,0);
});
test("cursor snapshot mantém ordenação por data e desempate de ID no histórico de RH",async()=>{
  const db=new MemoryFirestore(),collection=db.collection("tenants/a/development");
  db.seed("tenants/a/development/a",{date:"2026-12-27"});
  db.seed("tenants/a/development/b",{date:"2026-12-27"});
  db.seed("tenants/a/development/c",{date:"2026-12-26"});
  db.seed("tenants/a/development/undated",{title:"Registro sem data"});
  const first=await collection.orderBy("date","desc").limit(1).get();
  assert.equal(first.docs[0].id,"b");
  const second=await collection.orderBy("date","desc").startAfter(first.docs[0]).get();
  assert.deepEqual(second.docs.map(doc=>doc.id),["a","c"]);
});
