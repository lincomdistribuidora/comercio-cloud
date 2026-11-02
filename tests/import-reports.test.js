import { test } from "node:test";
import assert from "node:assert/strict";
import { demoRepository as repo } from "../src/infrastructure/demoRepository.js";
import { prepareLegacyImport } from "../src/domain/legacyImport.js";
import { inventoryReport, reportCSV } from "../src/domain/inventoryReports.js";
import { customerSummary } from "../src/domain/customerAccount.js";
const storage = new Map();
globalThis.localStorage = {
  getItem: (k) => storage.get(k) || null,
  setItem: (k, v) => storage.set(k, v),
};
const legacy = {
  format: "orbita-legacy-v1",
  sourceProjectId: "loja-antiga",
  produtos: [
    { id: "p1", nome: "Coca", valorVenda: "15,50", quantidadeEstoque: "36" },
  ],
  clientes: [
    {
      id: "c1",
      nome: "Cliente dívida",
      saldo: -32,
      contatos: [{ tipo: "WhatsApp", valor: "27999999999" }],
      endereco: { cidade: "Vitória" },
    },
    { id: "c2", nome: "Cliente crédito", saldo: "20,00", contatos: [] },
  ],
};
async function setup() {
  storage.clear();
  await repo.setupLocalAdmin("AdminTeste123!");
}
test("prévia mapeia preço/estoque, mantém contatos/endereço e sinais dos saldos sem mutar entrada", () => {
  const before = JSON.stringify(legacy),
    p = prepareLegacyImport(legacy, "products"),
    c = prepareLegacyImport(legacy, "customers");
  assert.equal(p.rows[0].price, 1550);
  assert.equal(p.rows[0].stock, 36);
  assert.equal(p.warnings.length, 1);
  assert.equal(c.rows[0].openingBalance, -3200);
  assert.equal(c.rows[1].openingBalance, 2000);
  assert.equal(c.rows[0].phone, "27999999999");
  assert.equal(c.rows[0].address.cidade, "Vitória");
  assert.equal(JSON.stringify(legacy), before);
});
test("importação completa, reexecução sem duplicar saldos/estoque, unidade isolada", async () => {
  await setup();
  await repo.command("demo-store", "importLegacy", {
    type: "products",
    input: legacy,
  });
  await repo.command("demo-store", "importLegacy", {
    type: "customers",
    input: legacy,
  });
  let d = await repo.read("demo-store");
  assert.equal(d.products[0].stock, 36);
  assert.equal(customerSummary(d, d.customers[0].id).balance, -3200);
  assert.equal(customerSummary(d, d.customers[1].id).credit, 2000);
  const counts = [
    d.products.length,
    d.customers.length,
    d.customerLedger.length,
    d.movements.length,
  ];
  await repo.command("demo-store", "importLegacy", {
    type: "products",
    input: legacy,
  });
  await repo.command("demo-store", "importLegacy", {
    type: "customers",
    input: legacy,
  });
  d = await repo.read("demo-store");
  assert.deepEqual(
    [
      d.products.length,
      d.customers.length,
      d.customerLedger.length,
      d.movements.length,
    ],
    counts,
  );
  const other = await repo.command("demo-store", "createEstablishment", {
    name: "Outra unidade",
  });
  assert.equal((await repo.read(other)).customers.length, 0);
  await repo.command(other, "importLegacy", {
    type: "customers",
    input: legacy,
  });
  assert.equal((await repo.read(other)).customers.length, 2);
});
test("qualquer erro bloqueia lote inteiro, inclusive estoque negativo/decimal e ID repetido", async () => {
  await setup();
  for (const products of [
    [
      ...legacy.produtos,
      { id: "p2", nome: "Inválido", valorVenda: 1, quantidadeEstoque: -1 },
    ],
    [{ ...legacy.produtos[0], quantidadeEstoque: 1.5 }],
    [legacy.produtos[0], legacy.produtos[0]],
    [{ ...legacy.produtos[0], valorVenda: "1.000" }],
  ]) {
    const input = { ...legacy, produtos: products };
    assert.ok(prepareLegacyImport(input, "products").errors.length);
    await assert.rejects(
      () =>
        repo.command("demo-store", "importLegacy", { type: "products", input }),
      /erros/,
    );
    assert.equal((await repo.read("demo-store")).products.length, 0);
  }
});
test("importação exige capacidade própria além do acesso ao cadastro", async () => {
  await setup();
  await repo.command("demo-store", "employee", {
    name: "Vendedor",
    username: "seller",
    role: "seller",
    permissions: ["sales.create", "products.write"],
    active: true,
    password: "PessoaTeste123!",
  });
  const e = (await repo.read("demo-store")).employees[0];
  await repo.switchDemoUser(e.uid);
  await assert.rejects(
    () =>
      repo.command("demo-store", "importLegacy", {
        type: "customers",
        input: legacy,
      }),
    /permissão/,
  );
});
test("mínimo validado, classificação inclusiva e CSV protege texto de fórmulas", async () => {
  await setup();
  await repo.command("demo-store", "product", {
    name: "Teste",
    price: 100,
    cost: 50,
    packSize: 1,
    minStock: 5,
  });
  const p = (await repo.read("demo-store")).products[0];
  await assert.rejects(
    () => repo.command("demo-store", "product", { ...p, minStock: -1 }),
    /inteiro/,
  );
  const r = inventoryReport([
    { ...p, stock: 0 },
    { ...p, stock: 5 },
    { ...p, stock: 6 },
  ]);
  assert.deepEqual(
    r.map((p) => p.status),
    ["empty", "low", "normal"],
  );
  assert.equal(r[0].replenish, 5);
  assert.equal(r[1].costValue, 250);
  assert.match(reportCSV(["Nome"], [["=cmd()"]]), /'=cmd/);
});
