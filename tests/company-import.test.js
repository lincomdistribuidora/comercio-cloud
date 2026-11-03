import { test } from "node:test";
import assert from "node:assert/strict";
import { demoRepository as repo } from "../src/infrastructure/demoRepository.js";
import { prepareCompanyImport } from "../src/domain/legacyImport.js";
import { customerSummary } from "../src/domain/customerAccount.js";
const storage = new Map();
globalThis.localStorage = {
  getItem: (k) => storage.get(k) || null,
  setItem: (k, v) => storage.set(k, v),
};
const input = {
  format: "orbita-legacy-v1",
  sourceProjectId: "distribuidora-play-boy",
  produtos: [{ id: "p1", nome: "Coca", valorVenda: 15, quantidadeEstoque: 30 }],
  clientes: [{ id: "c1", nome: "Yuri", saldo: -32, contatos: [] }],
  vendas: [
    {
      id: "v1",
      cliente: { id: "c1", nome: "Yuri" },
      produtos: [
        { produtoId: "p1", nome: "Coca", quantidade: 3, valorUnitario: 15 },
      ],
      pagamentos: [
        { forma: "Pix", valor: 10 },
        { forma: "Dinheiro", valor: 3 },
      ],
      pagamentoRecebido: 13,
      valor: "45.00",
      status: "Pendente",
      criadoEm: "2026-10-31T12:00:00Z",
    },
  ],
};
async function setup() {
  storage.clear();
  await repo.setupLocalAdmin("AdminTeste123!");
}
test("empresa importa relações e histórico sem reaplicar estoque, dívida ou caixa", async () => {
  await setup();
  await repo.command("demo-store", "importCompany", { input });
  let d = await repo.read("demo-store");
  assert.equal(d.products.length, 1);
  assert.equal(d.customers.length, 1);
  assert.equal(d.sales.length, 1);
  assert.equal(d.sales[0].customerId, d.customers[0].id);
  assert.equal(d.sales[0].items[0].productId, d.products[0].id);
  assert.equal(d.products[0].stock, 30);
  assert.equal(d.entries.length, 0);
  assert.equal(d.customerLedger.length, 1);
  let summary = customerSummary(d, d.customers[0].id);
  assert.equal(summary.balance, -3200);
  assert.equal(summary.spent, 4500);
  assert.equal(summary.received, 1300);
  await repo.command("demo-store", "importCompany", { input });
  d = await repo.read("demo-store");
  assert.equal(d.sales.length, 1);
  assert.equal(d.products[0].stock, 30);
  assert.equal(d.customerLedger.length, 1);
});
test("histórico não admite complementos ou baixa direta, recebimento na conta reduz apenas saldo atual", async () => {
  await setup();
  await repo.command("demo-store", "importCompany", { input });
  let d = await repo.read("demo-store");
  await assert.rejects(
    () =>
      repo.command("demo-store", "appendSale", {
        saleId: d.sales[0].id,
        productId: d.products[0].id,
        quantity: 1,
        pack: "unit",
        requestId: crypto.randomUUID(),
      }),
    /concluída/,
  );
  await assert.rejects(
    () =>
      repo.command("demo-store", "customerPayment", {
        saleId: d.sales[0].id,
        customerId: d.customers[0].id,
        payments: [{ method: "pix", amount: 1000 }],
        requestId: crypto.randomUUID(),
      }),
    /conta do cliente/,
  );
  await repo.command("demo-store", "customerPayment", {
    customerId: d.customers[0].id,
    payments: [{ method: "pix", amount: 1000 }],
    requestId: crypto.randomUUID(),
  });
  d = await repo.read("demo-store");
  assert.equal(customerSummary(d, d.customers[0].id).debt, 2200);
  assert.equal(d.products[0].stock, 30);
  assert.equal(
    d.entries
      .filter((e) => e.status === "paid")
      .reduce((n, e) => n + e.amount, 0),
    1000,
  );
});
test("venda inválida impede também produtos e clientes; arquivo antigo sem vendas pede reexportação", async () => {
  await setup();
  for (const bad of [
    { ...input, vendas: [{ ...input.vendas[0], criadoEm: "inválido" }] },
    { ...input, vendas: undefined },
  ]) {
    assert.ok(
      prepareCompanyImport(bad, await repo.read("demo-store")).errors.length,
    );
    await assert.rejects(
      () => repo.command("demo-store", "importCompany", { input: bad }),
      /erros/,
    );
    assert.equal((await repo.read("demo-store")).products.length, 0);
  }
});
test("produtos/clientes importados separadamente são reutilizados; destino é isolado", async () => {
  await setup();
  await repo.command("demo-store", "importLegacy", { type: "products", input });
  await repo.command("demo-store", "importLegacy", {
    type: "customers",
    input,
  });
  await repo.command("demo-store", "importCompany", { input });
  let d = await repo.read("demo-store");
  assert.equal(d.products.length, 1);
  assert.equal(d.customers.length, 1);
  assert.equal(customerSummary(d, d.customers[0].id).balance, -3200);
  const other = await repo.command("demo-store", "createEstablishment", {
    name: "Outra empresa",
  });
  assert.equal((await repo.read(other)).sales.length, 0);
});
test("referências removidas preservam snapshots e geram avisos para conferência", async () => {
  await setup();
  const source = {
    ...input,
    vendas: [
      {
        ...input.vendas[0],
        cliente: { id: "removido", nome: "Cliente antigo" },
        produtos: [
          {
            produtoId: "removido",
            nome: "Produto antigo",
            quantidade: 3,
            valorUnitario: 15,
          },
        ],
      },
    ],
  };
  const p = prepareCompanyImport(source, await repo.read("demo-store"));
  assert.equal(p.errors.length, 0);
  assert.ok(p.warnings.length >= 2);
  await repo.command("demo-store", "importCompany", { input: source });
  const sale = (await repo.read("demo-store")).sales[0];
  assert.equal(sale.customerId, "");
  assert.equal(sale.customerName, "Cliente antigo");
  assert.equal(sale.items[0].productId, "");
  assert.equal(sale.items[0].product, "Produto antigo");
});

test("alias de documento antigo remapeia relações e e-mail direto é preservado", async () => {
  await setup();
  const source = {
    ...input,
    produtos: [
      { ...input.produtos[0], id: "doc-produto", legacyEmbeddedId: "p1" },
    ],
    clientes: [
      {
        ...input.clientes[0],
        id: "doc-cliente",
        legacyEmbeddedId: "c1",
        email: "cliente@origem.com",
      },
    ],
  };
  await repo.command("demo-store", "importCompany", { input: source });
  const d = await repo.read("demo-store");
  assert.equal(d.customers[0].email, "cliente@origem.com");
  assert.equal(d.sales[0].customerId, d.customers[0].id);
  assert.equal(d.sales[0].items[0].productId, d.products[0].id);
});


test("pagamentos sem produtos do formulário antigo preservam histórico e backup sem duplicar saldo", async () => {
  await setup();
  const source = structuredClone(input);
  source.vendas.push({ ...source.vendas[0], id: "pagamento-avulso", produtos: [], valor: "0", tipo: "", pagamentos: [{ forma: "Pix", valor: 25 }, { forma: "Dinheiro", valor: 5 }], pagamentoRecebido: 30 });
  const preview = prepareCompanyImport(source, await repo.read("demo-store"));
  assert.equal(preview.errors.length, 0);
  assert.ok(preview.warnings.some((w) => w.includes("lançamento sem mercadorias")));
  await repo.command("demo-store", "importCompany", { input: source });
  const d = await repo.read("demo-store");
  const receipt = d.sales.find((s) => s.legacyPaymentOnly);
  assert.equal(receipt.items.length, 0);
  assert.equal(receipt.total, 0);
  assert.deepEqual(receipt.payments, [{ method: "pix", amount: 2500 }, { method: "cash", amount: 500 }]);
  assert.equal(d.products[0].stock, 30);
  assert.equal(d.entries.length, 0);
  assert.equal(d.customerLedger.length, 1);
  const summary = customerSummary(d, d.customers[0].id);
  assert.equal(summary.balance, -3200);
  assert.equal(summary.spent, 4500);
  assert.equal(summary.received, 4300);
  const { validateBackup } = await import("../src/domain/backup.js");
  const backup = await repo.exportBackup("demo-store");
  assert.doesNotThrow(() => validateBackup(backup));
  await repo.command("demo-store", "importCompany", { input: source });
  assert.equal((await repo.read("demo-store")).sales.length, 2);
  const bad = structuredClone(backup);
  bad.data.sales.find((s) => s.legacyPaymentOnly).historical = false;
  assert.throws(() => validateBackup(bad), /itens da venda/);
});

test("listas malformadas e registro sem produtos nem pagamento continuam bloqueando o lote", async () => {
  await setup();
  for (const changes of [{ produtos: [], pagamentos: [] }, { produtos: {} }, { pagamentos: {} }]) {
    const source = { ...input, vendas: [{ ...input.vendas[0], ...changes }] };
    assert.ok(prepareCompanyImport(source, await repo.read("demo-store")).errors.length);
    await assert.rejects(() => repo.command("demo-store", "importCompany", { input: source }), /erros/);
    assert.equal((await repo.read("demo-store")).products.length, 0);
  }
});
