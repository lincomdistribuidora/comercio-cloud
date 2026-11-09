import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  localFileStore,
  validateFile,
} from "../src/infrastructure/localFileStore.js";
import { demoRepository as repo } from "../src/infrastructure/demoRepository.js";
const values = new Map();
globalThis.localStorage = {
  getItem: (k) => values.get(k) || null,
  setItem: (k, v) => values.set(k, v),
  removeItem: (k) => values.delete(k),
};
test("IndexedDB preserva bytes e isola arquivos por estabelecimento", async () => {
  const file = new File(["conteudo local"], "arquivo.txt", {
    type: "text/plain",
  });
  const row = await localFileStore.upload("loja-a", file);
  assert.equal(row.size, file.size);
  assert.equal(row.blob, undefined);
  assert.equal((await localFileStore.list("loja-a")).length, 1);
  assert.equal((await localFileStore.list("loja-b")).length, 0);
  assert.equal(await localFileStore.download("loja-b", row.id), null);
  const blob = await localFileStore.download("loja-a", row.id);
  assert.equal(await blob.text(), "conteudo local");
  await localFileStore.remove("loja-b", row.id);
  assert.equal((await localFileStore.list("loja-a")).length, 1);
  await localFileStore.remove("loja-a", row.id);
  assert.equal((await localFileStore.list("loja-a")).length, 0);
});
test("documentos comuns de contratos e atendimento são aceitos", () => {
  for (const [name, type] of [
    ["contrato.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
    ["contrato.doc", "application/msword"],
    ["planilha.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
    ["planilha.xls", "application/vnd.ms-excel"],
  ]) {
    assert.doesNotThrow(() => validateFile(new File(["documento"], name, { type })));
  }
});
test("arquivos vazios, executáveis, SVG e tamanho acima do limite são recusados", () => {
  for (const file of [
    new File([], "vazio.txt", { type: "text/plain" }),
    new File(["x"], "x.svg", { type: "image/svg+xml" }),
    new File(["x"], "x.exe", { type: "application/octet-stream" }),
    new File([new Uint8Array(5 * 1024 * 1024 + 1)], "grande.pdf", {
      type: "application/pdf",
    }),
  ])
    assert.throws(() => validateFile(file));
});
test("capacidade de arquivos é independente de venda e de acesso à equipe", async () => {
  await repo.setupLocalAdmin("AdminTeste123!");
  await repo.assertFileAccess("demo-store");
  await repo.command("demo-store", "employee", {
    name: "Gabriel",
    username: "gabriel",
    role: "seller",
    permissions: ["sales.create"],
    active: true,
    salary: 0,
    password: "SenhaTeste123!",
  });
  const uid = (await repo.demoAccounts()).find(
    (a) => a.username === "gabriel",
  ).uid;
  await repo.switchDemoUser(uid);
  await assert.rejects(
    () => repo.assertFileAccess("demo-store"),
    /Sem permissão/,
  );
  await repo.switchDemoUser("demo-owner");
  const e = (await repo.read("demo-store")).employees[0];
  await repo.command("demo-store", "employee", {
    ...e,
    permissions: ["sales.create", "files.manage"],
  });
  await repo.switchDemoUser(uid);
  await repo.assertFileAccess("demo-store");
  await assert.rejects(() => repo.read("outra-loja"), /Sem acesso/);
});

test("restauração de mídia substitui só a unidade e rejeita lote inválido antes de alterar", async () => {
  const original = await localFileStore.upload(
    "restore-a",
    new File(["original"], "original.txt", { type: "text/plain" }),
  );
  await localFileStore.upload(
    "restore-b",
    new File(["vizinha"], "vizinha.txt", { type: "text/plain" }),
  );
  const rows = await localFileStore.snapshot("restore-a");
  await localFileStore.replace("restore-a", [
    {
      ...rows[0],
      id: "replacement",
      name: "novo.txt",
      size: 4,
      blob: new Blob(["novo"], { type: "text/plain" }),
    },
  ]);
  assert.equal((await localFileStore.list("restore-a"))[0].name, "novo.txt");
  assert.equal((await localFileStore.list("restore-b"))[0].name, "vizinha.txt");
  await assert.rejects(
    () =>
      localFileStore.replace("restore-a", [
        {
          id: "bad",
          name: "bad.exe",
          size: 1,
          blob: new Blob(["x"], { type: "application/octet-stream" }),
        },
      ]),
    /PNG/,
  );
  assert.equal((await localFileStore.list("restore-a"))[0].id, "replacement");
  await localFileStore.replace("restore-a", rows);
  assert.equal(
    await (await localFileStore.download("restore-a", original.id)).text(),
    "original",
  );
});
