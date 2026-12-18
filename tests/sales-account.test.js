import { test } from "node:test";
import assert from "node:assert/strict";
import { demoRepository as repo } from "../src/infrastructure/demoRepository.js";
import { customerSummary } from "../src/domain/customerAccount.js";
const storage = new Map();
globalThis.localStorage = {
  getItem: (k) => storage.get(k) || null,
  setItem: (k, v) => storage.set(k, v),
};
const tid = "demo-store";
let pid, cid;
async function setup() {
  storage.clear();
  await repo.setupLocalAdmin("AdminTeste123!");
  await repo.command(tid, "product", {
    name: "Cerveja",
    price: 500,
    packSize: 12,
    unit: "lata",
  });
  pid = (await repo.read(tid)).products[0].id;
  await repo.command(tid, "movement", {
    productId: pid,
    quantity: 10,
    pack: "package",
  });
  await repo.command(tid, "customer", { name: "Gabriel" });
  cid = (await repo.read(tid)).customers[0].id;
}
const sale = (extra = {}) =>
  repo.command(tid, "sale", {
    items: [{ productId: pid, quantity: 1, pack: "package" }],
    customerId: cid,
    payments: [],
    requestId: crypto.randomUUID(),
    ...extra,
  });
test("carrinho agrega produto repetido, pagamento misto e recebimentos parciais sem duplicar caixa", async () => {
  await setup();
  await sale({
    items: [
      { productId: pid, quantity: 1, pack: "package" },
      { productId: pid, quantity: 2, pack: "unit" },
    ],
    payments: [
      { method: "pix", amount: 2000 },
      { method: "credit_card", amount: 1000 },
    ],
  });
  let d = await repo.read(tid);
  assert.equal(d.products[0].stock, 106);
  assert.equal(d.sales[0].total, 7000);
  assert.equal(d.sales[0].outstanding, 4000);
  assert.equal(customerSummary(d, cid).balance, -4000);
  const requestId = crypto.randomUUID(),
    payload = {
      customerId: cid,
      payments: [{ method: "debit_card", amount: 1500 }],
      requestId,
    };
  await repo.command(tid, "customerPayment", payload);
  await repo.command(tid, "customerPayment", payload);
  d = await repo.read(tid);
  assert.equal(d.sales[0].outstanding, 2500);
  assert.equal(
    d.entries
      .filter((e) => e.status === "paid")
      .reduce((n, e) => n + e.amount, 0),
    4500,
  );
  assert.equal(
    d.entries
      .filter((e) => e.status === "planned")
      .reduce((n, e) => n + e.amount, 0),
    2500,
  );
  await assert.rejects(
    () => repo.command(tid, "settle", { id: "due-" + d.sales[0].id }),
    /extrato/,
  );
});
test("excedente vira crédito, próxima compra usa crédito sem novo recebimento", async () => {
  await setup();
  await sale({ payments: [{ method: "cash", amount: 8000 }] });
  let d = await repo.read(tid);
  assert.equal(customerSummary(d, cid).credit, 2000);
  await sale({ items: [{ productId: pid, quantity: 2, pack: "unit" }] });
  d = await repo.read(tid);
  assert.equal(customerSummary(d, cid).credit, 1000);
  assert.equal(d.sales[0].outstanding, 0);
  assert.equal(
    d.entries
      .filter((e) => e.status === "paid")
      .reduce((n, e) => n + e.amount, 0),
    8000,
  );
});
test("falhas de estoque, cliente, meio e valor não gravam parcialmente; avulso exige pagamento exato", async () => {
  await setup();
  const before = JSON.stringify(await repo.read(tid));
  for (const extra of [
    { customerId: "other" },
    { payments: [{ method: "credit", amount: 500 }] },
    { payments: [{ method: "pix", amount: 0.5 }] },
    { customerId: "" },
    { customerId: "", payments: [{ method: "cash", amount: 7000 }] },
    { items: [{ productId: pid, quantity: 121, pack: "unit" }] },
  ])
    await assert.rejects(() => sale(extra));
  assert.equal(JSON.stringify(await repo.read(tid)), before);
});
test("aprovação aplica saldo e estoque só uma vez; vendedor não recebe nem ajusta saldo", async () => {
  await setup();
  await repo.command(tid, "settings", { salePolicy: "approval" });
  await repo.command(tid, "employee", {
    name: "Vendedor",
    username: "seller",
    role: "seller",
    active: true,
    permissions: ["sales.create"],
    password: "Vendedor123!",
  });
  const employee = (await repo.read(tid)).employees[0];
  await repo.switchDemoUser(employee.uid);
  await assert.rejects(() => sale(), /não foi liberado/);
  await assert.rejects(() => repo.command(tid, "customerSaleAccess", { customerId:cid, allowed:true }), /permissão/);
  await repo.switchDemoUser("demo-owner");
  await repo.command(tid, "customerSaleAccess", { customerId:cid, allowed:true });
  await repo.switchDemoUser(employee.uid);
  const requestId = crypto.randomUUID();
  await sale({ requestId });
  await sale({ requestId });
  let d = await repo.read(tid);
  assert.equal(d.sales.length, 1);
  assert.equal(d.customerLedger.length, 0);
  assert.equal(d.products[0].stock, 120);
  await assert.rejects(
    () =>
      repo.command(tid, "customerPayment", {
        customerId: cid,
        payments: [{ method: "cash", amount: 100 }],
        requestId: crypto.randomUUID(),
      }),
    /permissão/,
  );
  await repo.switchDemoUser("demo-owner");
  await repo.command(tid, "approve", { id: d.sales[0].id });
  d = await repo.read(tid);
  assert.equal(d.sales[0].outstanding, 6000);
  assert.equal(customerSummary(d, cid).debt, 6000);
  assert.equal(d.products[0].stock, 108);
  await assert.rejects(
    () => repo.command(tid, "approve", { id: d.sales[0].id }),
    /processada/,
  );
});
test("ajustes justificados não geram caixa e filial não aceita cliente da matriz", async () => {
  await setup();
  await repo.command(tid, "customerAdjustment", {
    customerId: cid,
    amount: 1000,
    description: "Saldo inicial",
    requestId: crypto.randomUUID(),
  });
  await sale();
  let d = await repo.read(tid);
  assert.equal(d.sales[0].outstanding, 5000);
  assert.equal(d.entries.filter((e) => e.status === "paid").length, 0);
  const other = await repo.command(tid, "createEstablishment", {
    name: "Filial",
    parentTenantId: tid,
  });
  await assert.rejects(
    () =>
      repo.command(other, "customerPayment", {
        customerId: cid,
        payments: [{ method: "cash", amount: 100 }],
        requestId: crypto.randomUUID(),
      }),
    /Cliente não encontrado/,
  );
  assert.equal(customerSummary(await repo.read(tid), cid).debt, 5000);
});
test("legado a receber permanece fiado; recebido antigo continua dinheiro", async () => {
  await setup();
  const raw = JSON.parse(storage.get("orbita-demo-v1")),
    d = raw.data[tid];
  delete d.customerLedger;
  d.sales = [
    {
      id: "old",
      productId: pid,
      product: "Cerveja",
      quantity: 1,
      total: 500,
      status: "completed",
      customerId: cid,
      payment: "credit",
      date: "2026-11-01T12:00:00Z",
    },
  ];
  d.entries = [{ id: "old", amount: 500, status: "planned" }];
  storage.set("orbita-demo-v1", JSON.stringify(raw));
  const result = await repo.read(tid);
  assert.equal(customerSummary(result, cid).debt, 500);
  assert.equal(result.sales[0].payments.length, 0);
  assert.equal(result.entries.length, 1);
  assert.equal(result.entries[0].category, "receivable");
});

test("complemento preserva itens, soma débito e baixa estoque uma só vez", async () => {
  await setup();
  await sale();
  let d = await repo.read(tid);
  const sid = d.sales[0].id,
    beforeItem = structuredClone(d.sales[0].items[0]);
  const payload = {
    saleId: sid,
    productId: pid,
    quantity: 2,
    pack: "unit",
    requestId: crypto.randomUUID(),
  };
  await repo.command(tid, "appendSale", payload);
  await repo.command(tid, "appendSale", payload);
  d = await repo.read(tid);
  assert.equal(d.sales[0].total, 7000);
  assert.equal(d.sales[0].outstanding, 7000);
  assert.equal(d.products[0].stock, 106);
  assert.deepEqual(d.sales[0].items[0], beforeItem);
  assert.equal(d.sales[0].items.length, 2);
  assert.equal(customerSummary(d, cid).debt, 7000);
  const before = JSON.stringify(d);
  await assert.rejects(
    () =>
      repo.command(tid, "appendSale", {
        ...payload,
        quantity: 1000,
        requestId: crypto.randomUUID(),
      }),
    /Estoque/,
  );
  assert.equal(JSON.stringify(await repo.read(tid)), before);
});
test("recebimento no detalhe prioriza compra selecionada e valida vínculo do cliente", async () => {
  await setup();
  await sale();
  let d = await repo.read(tid);
  const first = d.sales[0].id;
  await sale();
  d = await repo.read(tid);
  const second = d.sales[0].id;
  await repo.command(tid, "customerPayment", {
    customerId: cid,
    saleId: second,
    payments: [{ method: "pix", amount: 6000 }],
    requestId: crypto.randomUUID(),
  });
  d = await repo.read(tid);
  assert.equal(d.sales.find((s) => s.id === second).outstanding, 0);
  assert.equal(d.sales.find((s) => s.id === first).outstanding, 6000);
  assert.equal(customerSummary(d, cid).debt, 6000);
  await assert.rejects(
    () =>
      repo.command(tid, "customerPayment", {
        customerId: cid,
        saleId: "other",
        payments: [{ method: "pix", amount: 100 }],
        requestId: crypto.randomUUID(),
      }),
    /Venda não encontrada/,
  );
});
test("vendedor pode complementar com política automática, mas não ignora aprovação e não recebe", async () => {
  await setup();
  await sale();
  const sid = (await repo.read(tid)).sales[0].id;
  await repo.command(tid, "employee", {
    name: "Vendedor",
    username: "seller",
    role: "seller",
    active: true,
    permissions: ["sales.create"],
    password: "Vendedor123!",
  });
  const employee = (await repo.read(tid)).employees[0];
  await repo.command(tid, "settings", { salePolicy: "approval" });
  await repo.switchDemoUser(employee.uid);
  await assert.rejects(
    () =>
      repo.command(tid, "appendSale", {
        saleId: sid,
        productId: pid,
        quantity: 1,
        pack: "unit",
        requestId: crypto.randomUUID(),
      }),
    /permissão/,
  );
  await assert.rejects(
    () =>
      repo.command(tid, "customerPayment", {
        customerId: cid,
        saleId: sid,
        payments: [{ method: "cash", amount: 100 }],
        requestId: crypto.randomUUID(),
      }),
    /permissão/,
  );
  await repo.switchDemoUser("demo-owner");
  await repo.command(tid, "settings", { salePolicy: "automatic" });
  await repo.switchDemoUser(employee.uid);
  await repo.command(tid, "appendSale", {
    saleId: sid,
    productId: pid,
    quantity: 1,
    pack: "unit",
    requestId: crypto.randomUUID(),
  });
  assert.equal((await repo.read(tid)).sales[0].total, 6500);
});

test("pagamentos preservam o horário informado no rascunho", async () => {
  await setup();
  const recordedAt = new Date().toISOString();
  await sale({ payments:[{method:"pix", amount:6000, recordedAt}] });
  const data = await repo.read(tid);
  assert.equal(data.sales[0].payments[0].recordedAt, recordedAt);
});
