import { test } from "node:test";
import assert from "node:assert/strict";
import { demoRepository as repo } from "../src/infrastructure/demoRepository.js";
import { validateBackup } from "../src/domain/backup.js";
import {
  createArchive,
  readArchive,
} from "../src/infrastructure/backupArchive.js";
import { unzipSync, strFromU8, zipSync, strToU8 } from "fflate";
const storage = new Map();
globalThis.localStorage = {
  getItem: (k) => storage.get(k) || null,
  setItem: (k, v) => storage.set(k, v),
};
async function setup() {
  storage.clear();
  await repo.setupLocalAdmin("AdminTeste123!");
  await repo.command("demo-store", "product", {
    name: "Coca",
    price: 500,
    cost: 200,
    stock: 0,
    packSize: 12,
    minStock: 4,
  });
  await repo.command("demo-store", "customer", { name: "Cliente" });
}
test("dono exporta backup restaurável sem senhas ou identidades de autenticação", async () => {
  await setup();
  await repo.command("demo-store", "employee", {
    name: "Gabriel",
    username: "gabriel",
    role: "seller",
    permissions: ["sales.create"],
    active: true,
    password: "GabrielTeste123!",
  });
  const backup = await repo.exportBackup("demo-store");
  assert.equal(backup.data.employees[0].uid, undefined);
  assert.equal(backup.data.employees[0].hasLocalPassword, undefined);
  assert.ok(validateBackup(backup));
  const other = await repo.command("demo-store", "createEstablishment", {
    name: "Destino",
  });
  await repo.command(other, "restoreBackup", { backup });
  const data = await repo.read(other);
  assert.equal(data.products[0].name, "Coca");
  assert.equal(data.employees[0].hasLocalPassword, false);
  assert.notEqual(
    data.employees[0].uid,
    (await repo.read("demo-store")).employees[0].uid,
  );
  assert.equal(
    (await repo.memberships()).find((t) => t.id === other).member.role,
    "owner",
  );
});
test("ZIP contém binários originais, tabelas CSV separadas e checksum; corrupção é rejeitada", async () => {
  await setup();
  const backup = await repo.exportBackup("demo-store"),
    blob = new Blob(["arquivo original"], { type: "text/plain" }),
    media = [
      {
        id: "arquivo-1",
        name: "nota.txt",
        type: blob.type,
        size: blob.size,
        date: new Date().toISOString(),
        blob,
      },
    ];
  const bytes = await createArchive(backup, media, { includeMedia: true });
  const files = unzipSync(bytes);
  assert.equal(
    strFromU8(files["media/arquivo-1-nota.txt"]),
    "arquivo original",
  );
  assert.ok(files["csv/products.csv"]);
  const restored = await readArchive(bytes);
  assert.equal(await restored.media[0].blob.text(), "arquivo original");
  files["backup.json"] = strToU8(
    strFromU8(files["backup.json"]).replace("Coca", "Outra"),
  );
  await assert.rejects(() => readArchive(zipSync(files)), /Integridade/);
  await assert.rejects(() => readArchive(awaitZip()), /ZIP|JSON/);
  function awaitZip() {
    return zipSync({ "csv/products.csv": strToU8("nome;valor") });
  }
});
test("restauração valida antes de substituir e não aceita privilégios globais ou revisão desatualizada", async () => {
  await setup();
  const backup = await repo.exportBackup("demo-store");
  const bad = structuredClone(backup);
  bad.data.products[0].stock = -1.5;
  await assert.rejects(
    () => repo.command("demo-store", "restoreBackup", { backup: bad }),
    /Backup inválido/,
  );
  assert.equal((await repo.read("demo-store")).products[0].stock, 0);
  const elevated = structuredClone(backup);
  elevated.data.employees = [
    { id: "admin", name: "Inválido", role: "owner", permissions: [] },
  ];
  assert.throws(() => validateBackup(elevated), /permissões/);
  await repo.command("demo-store", "customer", { name: "Após backup" });
  await assert.rejects(
    () =>
      repo.command("demo-store", "restoreBackup", {
        backup,
        expectedRevision: backup.source.revision,
      }),
    /mudaram/,
  );
});
test("vendedor não exporta/restaura/exclui; exclusão sem histórico e arquivo com vínculos", async () => {
  await setup();
  let d = await repo.read("demo-store");
  const pid = d.products[0].id,
    cid = d.customers[0].id;
  await repo.command("demo-store", "deleteItem", {
    collection: "customers",
    id: cid,
  });
  assert.equal((await repo.read("demo-store")).customers.length, 0);
  await repo.command("demo-store", "movement", {
    productId: pid,
    quantity: 1,
    pack: "unit",
    reason: "Entrada",
  });
  await repo.command("demo-store", "deleteItem", {
    collection: "products",
    id: pid,
  });
  d = await repo.read("demo-store");
  assert.equal(d.products[0].archived, true);
  assert.equal(d.movements.length, 1);
  await repo.command("demo-store", "unarchiveItem", {
    collection: "products",
    id: pid,
  });
  await repo.command("demo-store", "employee", {
    name: "Gabriel",
    username: "gabriel",
    role: "seller",
    permissions: ["sales.create", "files.manage", "employees.manage"],
    active: true,
    password: "GabrielTeste123!",
  });
  const employee = (await repo.read("demo-store")).employees[0],
    backup = await repo.exportBackup("demo-store");
  await repo.switchDemoUser(employee.uid);
  await assert.rejects(() => repo.exportBackup("demo-store"), /dono/);
  await assert.rejects(
    () => repo.command("demo-store", "restoreBackup", { backup }),
    /dono/,
  );
  await assert.rejects(
    () =>
      repo.command("demo-store", "deleteItem", {
        collection: "products",
        id: pid,
      }),
    /dono/,
  );
});

test("CSV normaliza arrays e divide textos longos sem exceder célula de planilha", async () => {
  await setup();
  await repo.command("demo-store", "customer", {
    name: "Texto longo",
    notes: "a".repeat(65000),
    contacts: [{ tipo: "Telefone", valor: "27999999999" }],
  });
  const backup = await repo.exportBackup("demo-store"),
    bytes = await createArchive(backup, [], { json: false, csv: true }),
    files = unzipSync(bytes);
  assert.ok(files["csv/customers_contacts.csv"]);
  assert.ok(files["csv/textos_longos.csv"]);
  assert.ok(!strFromU8(files["csv/customers.csv"]).includes("a".repeat(32000)));
  await assert.rejects(() => readArchive(bytes), /JSON/);
});

