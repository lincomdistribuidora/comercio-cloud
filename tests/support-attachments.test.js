import test from "node:test";
import assert from "node:assert/strict";
import { SUPPORT_FILE_LIMIT, SUPPORT_CHUNK_SIZE, SUPPORT_FILE_TYPE, validSupportName, validSupportSize, supportDisposition, supportChunk } from "../functions/src/domain/supportAttachments.js";
import { syncDiagnosticCsv } from "../src/application/syncDiagnostics.js";

test("anexos opacos preservam CSV, JSON, ZIP, Excel, extensões novas e nomes Unicode",()=>{
  for (const name of ["relatório.csv","fila.json","dados.zip","planilha.xlsx","dados.kmz","log.extensão","sem-extensão","arquivo.html"]) {
    assert.ok(validSupportName(name));
    assert.ok(supportDisposition(name).startsWith("attachment;"));
    assert.ok(supportDisposition(name).includes(encodeURIComponent(name)));
  }
  assert.equal(SUPPORT_FILE_TYPE,"application/octet-stream");
  for(const name of ["../x.csv","a/b","a\\b","a\r\nb","", "  ", ".", ".."])assert.equal(validSupportName(name),false);
  assert.equal(validSupportSize(0),false);
  assert.equal(validSupportSize(SUPPORT_FILE_LIMIT),true);
  assert.equal(validSupportSize(SUPPORT_FILE_LIMIT+1),false);
});

test("download cobre todos os bytes em blocos limitados e rejeita intervalos inválidos",()=>{
  let next=0,blocks=0;
  while(next<SUPPORT_FILE_LIMIT){
    const {start,end}=supportChunk(SUPPORT_FILE_LIMIT,next);
    assert.equal(start,next);assert.equal(end-start+1,SUPPORT_CHUNK_SIZE);
    next=end+1;blocks++;
  }
  assert.equal(blocks,5);
  assert.deepEqual(supportChunk(SUPPORT_CHUNK_SIZE+7,SUPPORT_CHUNK_SIZE),{start:SUPPORT_CHUNK_SIZE,end:SUPPORT_CHUNK_SIZE+6});
  for(const offset of [-1,1,SUPPORT_FILE_LIMIT])assert.throws(()=>supportChunk(SUPPORT_FILE_LIMIT,offset));
});

test("CSV técnico não inclui nome, ID, payload ou mensagem privada da fila",()=>{
  const csv=syncDiagnosticCsv({version:"0.90.0",connection:"online",catalogCount:4,pending:51,failed:1,events:[]},[
    {action:"product",status:"failed",errorCode:"functions/failed-precondition",baseRevision:28,payload:{name:"segredo"},error:"cliente privado",uid:"private-uid"},
    {action:"inventoryCount",status:"pending",payload:{productId:"private-id",counted:55}}
  ]);
  assert.ok(csv.startsWith("\uFEFF"));assert.ok(csv.includes('"firebase-products"'));
  assert.ok(csv.includes('"failed-precondition"'));assert.ok(csv.includes('"inventoryCount"'));
  for(const value of ["segredo","cliente privado","private-uid","private-id"])assert.ok(!csv.includes(value));
});
