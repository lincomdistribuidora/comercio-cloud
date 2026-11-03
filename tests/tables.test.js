import { test } from "node:test";
import assert from "node:assert/strict";
import { demoRepository as repo } from "../src/infrastructure/demoRepository.js";
import { customerSummary } from "../src/domain/customerAccount.js";
import { validateBackup } from "../src/domain/backup.js";
import { readSaleDraft } from "../src/domain/saleDraft.js";
const storage = new Map();
globalThis.localStorage = {
  getItem: (k) => storage.get(k) || null,
  setItem: (k, v) => storage.set(k, v),
  removeItem: (k) => storage.delete(k),
};
const tid = "demo-store";
async function setup() {
  storage.clear();
  await repo.setupLocalAdmin("AdminTeste123!");
  await repo.command(tid, "product", {
    name: "Cerveja",
    price: 500,
    cost: 200,
    packSize: 12,
  });
  const p = (await repo.read(tid)).products[0];
  await repo.command(tid, "movement", {
    productId: p.id,
    pack: "unit",
    quantity: 100,
    reason: "Inicial",
  });
  for (const name of ["A", "B", "C"])
    await repo.command(tid, "customer", { name });
  await repo.command(tid, "tableSettings", { enabled: true });
}
async function operation(
  action,
  payload = {},
  requestId = crypto.randomUUID(),
) {
  const table = (await repo.read(tid)).tables[0];
  const request = {
    tableId: table?.id,
    version: table?.version,
    requestId,
    ...payload,
  };
  await repo.command(tid, action, request);
  return request;
}
async function openAndServe() {
  await operation("tableOpen", { nickname: "Futebol domingo" });
  await operation("tableAdd", {
    productId: (await repo.read(tid)).products[0].id,
    quantity: 10,
    pack: "unit",
  });
}

test("mesa distribui resto a devedores e recebe depois sem duplicar venda, estoque ou caixa", async () => {
  await setup();
  await openAndServe();
  let d = await repo.read(tid);
  const [a, , c] = d.customers;
  const pay = await operation("tablePay", {
    payerName: "A",
    customerId: a.id,
    payments: [{ method: "pix", amount: 1000 }],
  });
  await repo.command(tid, "tablePay", pay);
  await operation("tablePay", {
    payerName: "Amigos",
    payments: [{ method: "cash", amount: 2000 }],
  });
  const close = await operation("tableClose", {
    debts: [
      { customerId: a.id, amount: 1500 },
      { customerId: c.id, amount: 500 },
    ],
  });
  await repo.command(tid, "tableClose", close);
  d = await repo.read(tid);
  assert.equal(d.tables[0].status, "closed");
  assert.equal(d.sales.length, 1);
  assert.equal(d.sales[0].total, 5000);
  assert.equal(d.products[0].stock, 90);
  assert.equal(d.sales[0].outstanding, 2000);
  assert.equal(
    d.entries
      .filter((e) => e.status === "paid")
      .reduce((n, e) => n + e.amount, 0),
    3000,
  );
  assert.equal(customerSummary(d, a.id).spent, 2500);
  assert.equal(customerSummary(d, a.id).received, 1000);
  assert.equal(customerSummary(d, a.id).balance, -1500);
  assert.equal(customerSummary(d, c.id).balance, -500);
  await repo.command(tid, "customerPayment", {
    customerId: a.id,
    saleId: d.sales[0].id,
    payments: [{ method: "debit_card", amount: 1500 }],
    requestId: "later",
  });
  d = await repo.read(tid);
  assert.equal(customerSummary(d, a.id).balance, 0);
  assert.equal(customerSummary(d, c.id).balance, -500);
  assert.equal(d.sales[0].outstanding, 500);
  assert.equal(
    d.entries
      .filter((e) => e.status === "paid")
      .reduce((n, e) => n + e.amount, 0),
    4500,
  );
  assert.equal(
    d.entries
      .filter((e) => e.category === "receivable")
      .reduce((n, e) => n + e.amount, 0),
    500,
  );
  assert.ok(validateBackup(await repo.exportBackup(tid)).tables.length);
});

test("rateio incompleto, duplicado, cliente de outra empresa e excedente não gravam", async () => {
  await setup();
  await openAndServe();
  const a = (await repo.read(tid)).customers[0];
  for (const debts of [
    [],
    [{ customerId: a.id, amount: 4900 }],
    [
      { customerId: a.id, amount: 3000 },
      { customerId: a.id, amount: 2000 },
    ],
    [{ customerId: "other", amount: 5000 }],
  ]) {
    const before = localStorage.getItem("orbita-demo-v1");
    await assert.rejects(
      () => operation("tableClose", { debts }),
      /restante|distintos/,
    );
    assert.equal(localStorage.getItem("orbita-demo-v1"), before);
  }
  await assert.rejects(
    () =>
      operation("tablePay", {
        payerName: "Excesso",
        payments: [{ method: "cash", amount: 5001 }],
      }),
    /excede/,
  );
  await assert.rejects(
    () =>
      operation("tableAdd", {
        productId: JSON.parse(localStorage.getItem("orbita-demo-v1")).data[tid]
          .products[0].id,
        quantity: 999,
        pack: "unit",
      }),
    /insuficiente/,
  );
});

test("vendedor opera mesa habilitada, configuração é autorizada e fechamento respeita aprovação", async () => {
  await setup();
  await openAndServe();
  const settings = (await repo.read(tid)).settings;
  await repo.command(tid, "settings", { ...settings, salePolicy: "approval" });
  await repo.command(tid, "employee", {
    name: "Gabriel",
    username: "gabriel",
    password: "Gabriel123!",
    role: "seller",
    active: true,
    permissions: ["sales.create"],
  });
  await repo.logout();
  await repo.login("gabriel", "Gabriel123!", {
    method: "username",
    tenantId: tid,
  });
  await assert.rejects(
    () => repo.command(tid, "tableSettings", { enabled: false }),
    /Sem permissão/,
  );
  await operation("tablePay", {
    payerName: "Time",
    payments: [{ method: "pix", amount: 5000 }],
  });
  await assert.rejects(
    () => operation("tableClose", { debts: [] }),
    /autorização/,
  );
  await repo.logout();
  await repo.login("lincomdistribuidora@gmail.com", "AdminTeste123!");
  await operation("tableClose", { debts: [] });
  assert.equal((await repo.read(tid)).sales.length, 1);
});

test("versão desatualizada bloqueia lançamento, desabilitar não abandona mesa e vazio pode cancelar", async () => {
  await setup();
  await operation("tableOpen", { nickname: "Mesa antiga" });
  const old = (await repo.read(tid)).tables[0];
  await operation("tableAdd", {
    productId: (await repo.read(tid)).products[0].id,
    quantity: 1,
    pack: "unit",
  });
  await assert.rejects(
    () =>
      repo.command(tid, "tablePay", {
        tableId: old.id,
        version: old.version,
        requestId: "stale",
        payerName: "A",
        payments: [{ method: "cash", amount: 500 }],
      }),
    /Atualize/,
  );
  await repo.command(tid, "tableSettings", { enabled: false });
  await assert.rejects(
    () => operation("tableOpen", { nickname: "Nova" }),
    /desabilitadas/,
  );
  await operation("tablePay", {
    payerName: "A",
    payments: [{ method: "cash", amount: 500 }],
  });
  await operation("tableClose", { debts: [] });
  await repo.command(tid, "tableSettings", { enabled: true });
  await operation("tableOpen", { nickname: "Vazia" });
  await operation("tableCancel");
  assert.equal((await repo.read(tid)).tables[0].status, "cancelled");
});

test("backup de mesa aberta restaura sem reaplicar estoque e valida referências de pagamentos", async () => {
  await setup();
  await openAndServe();
  const a = (await repo.read(tid)).customers[0];
  await operation("tablePay", {
    payerName: "A",
    customerId: a.id,
    payments: [{ method: "cash", amount: 500 }],
  });
  await repo.command(tid, "deleteItem", { collection: "customers", id: a.id });
  assert.equal((await repo.read(tid)).customers[0].archived, true);
  const backup = await repo.exportBackup(tid),
    target = await repo.command(tid, "createEstablishment", {
      name: "Restore",
    });
  await repo.command(target, "restoreBackup", { backup });
  const d = await repo.read(target);
  assert.equal(d.tables[0].status, "open");
  assert.equal(d.products[0].stock, 90);
  assert.equal(d.entries.filter((e) => e.status === "paid").length, 1);
});

test("rascunho vazio não gera aviso, conteúdo pode ser retomado e JSON inválido não quebra tela", () => {
  const key = "draft";
  localStorage.setItem(
    key,
    JSON.stringify({ items: [], payments: [], customerId: "" }),
  );
  assert.equal(readSaleDraft(localStorage, key), null);
  localStorage.setItem(
    key,
    JSON.stringify({
      items: [{ productId: "p", quantity: 1, pack: "unit" }],
      payments: [],
      customerId: "",
    }),
  );
  assert.equal(readSaleDraft(localStorage, key).items.length, 1);
  localStorage.setItem(key, "{");
  assert.equal(readSaleDraft(localStorage, key), null);
});

test("mesa totalmente paga sem cliente fecha uma única vez; mesa de outra loja não pode ser usada", async () => {
  await setup();
  await openAndServe();
  const payment = await operation("tablePay", {
    payerName: "Time de futebol",
    payments: [{ method: "credit_card", amount: 5000 }],
  });
  await repo.command(tid, "tablePay", payment);
  const close = await operation("tableClose", { debts: [] });
  await repo.command(tid, "tableClose", close);
  const d = await repo.read(tid);
  assert.equal(d.sales[0].outstanding, 0);
  assert.equal(d.sales[0].total, 5000);
  assert.equal(d.customerLedger.length, 0);
  assert.equal(d.entries.filter((e) => e.status === "paid").length, 1);
  const other = await repo.command(tid, "createEstablishment", {
    name: "Outra loja",
  });
  await assert.rejects(
    () => repo.command(other, "tablePay", { ...payment, requestId: "foreign" }),
    /não encontrada/,
  );
  await assert.rejects(
    () =>
      operation("tableAdd", {
        productId: d.products[0].id,
        quantity: 1,
        pack: "unit",
      }),
    /encerrada/,
  );
});

test("crédito já existente do cliente reduz seu recebível sem gerar caixa novamente", async () => {
  await setup();
  const a = (await repo.read(tid)).customers[0];
  await repo.command(tid, "customerAdjustment", {
    customerId: a.id,
    amount: 500,
    description: "Crédito anterior",
    requestId: "credit",
  });
  await openAndServe();
  await operation("tablePay", {
    payerName: "A",
    customerId: a.id,
    payments: [{ method: "cash", amount: 1000 }],
  });
  await operation("tableClose", {
    debts: [{ customerId: a.id, amount: 4000 }],
  });
  const d = await repo.read(tid);
  assert.equal(d.sales[0].outstanding, 3500);
  assert.equal(customerSummary(d, a.id).balance, -3500);
  assert.equal(
    d.entries
      .filter((e) => e.status === "paid")
      .reduce((n, e) => n + e.amount, 0),
    1000,
  );
});
