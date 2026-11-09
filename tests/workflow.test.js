import { test } from "node:test";
import assert from "node:assert/strict";
import { demoRepository as repo } from "../src/infrastructure/demoRepository.js";
const storage = new Map();
globalThis.localStorage = {
  getItem: (k) => storage.get(k) || null,
  setItem: (k, v) => storage.set(k, v),
  removeItem: (k) => storage.delete(k),
};
test("cadastro, embalagem, venda, financeiro e aprovação sem baixa duplicada", async () => {
  await repo.setupLocalAdmin("AdminTeste123!");
  const tid = (await repo.memberships())[0].id;
  await repo.command(tid, "product", {
    name: "Cerveja",
    sku: "1",
    unit: "lata",
    packName: "Fardo",
    packSize: 12,
    price: 500,
    cost: 300,
  });
  const pid = (await repo.read(tid)).products[0].id;
  await repo.command(tid, "movement", {
    productId: pid,
    quantity: 3,
    pack: "package",
    reason: "Compra",
  });
  assert.equal((await repo.read(tid)).products[0].stock, 36);
  await repo.command(tid, "sale", {
    productId: pid,
    quantity: 1,
    pack: "package",
    payment: "cash",
  });
  let data = await repo.read(tid);
  assert.equal(data.products[0].stock, 24);
  assert.equal(data.entries[0].amount, 6000);
  assert.equal(data.entries[0].status, "paid");
  await assert.rejects(
    () =>
      repo.command(tid, "sale", {
        productId: pid,
        quantity: 3,
        pack: "package",
        payment: "cash",
      }),
    /Estoque insuficiente/,
  );
  await repo.command(tid, "settings", { salePolicy: "approval" });
  await repo.command(tid, "employee", {
    name: "Gabriel",
    email: "gabriel@example.test",
    role: "seller",
    permissions: ["sales.create"],
    active: true,
    salary: 150000,
    notes: "Privado",
    password: "GabrielTeste123!",
  });
  const gabriel = (await repo.demoAccounts()).find(
    (a) => a.email === "gabriel@example.test",
  );
  await repo.switchDemoUser(gabriel.uid);
  assert.equal((await repo.memberships())[0].member.role, "seller");
  await assert.rejects(
    () => repo.command(tid, "product", { name: "Não permitido" }),
    /Sem permissão/,
  );
  await repo.command(tid, "sale", {
    productId: pid,
    quantity: 1,
    pack: "package",
    payment: "cash",
  });
  data = await repo.read(tid);
  assert.equal(data.products[0].stock, 24);
  assert.equal(data.sales[0].status, "pending");
  assert.equal(data.entries.length, 0);
  await assert.rejects(
    () => repo.command(tid, "approve", { id: data.sales[0].id }),
    /Sem permissão/,
  );
  const restricted = await repo.read(tid);
  assert.equal(restricted.employees.length, 0);
  assert.equal(restricted.entries.length, 0);
  await repo.switchDemoUser("demo-owner");
  await repo.command(tid, "approve", { id: data.sales[0].id });
  assert.equal((await repo.read(tid)).products[0].stock, 12);
  await assert.rejects(
    () => repo.command(tid, "approve", { id: data.sales[0].id }),
    /já processada/,
  );
  assert.equal((await repo.read(tid)).products[0].stock, 12);
});
test("novo estabelecimento não compartilha catálogo com outro", async () => {
  const tid = await repo.command(null, "onboard", { name: "Segunda loja" });
  assert.equal((await repo.read(tid)).products.length, 0);
  assert.equal((await repo.read("demo-store")).products.length, 1);
});

test("funcionário inativo não entra e bloqueio não altera dados da empresa", async () => {
  const tid = "demo-store";
  const employee = (await repo.read(tid)).employees[0];
  await repo.command(tid, "employee", { ...employee, active: false });
  await assert.rejects(() => repo.switchDemoUser(employee.uid), /inativo/);
  assert.equal((await repo.read(tid)).products[0].stock, 12);
});
test("edição de permissões afeta sessão seguinte sem criar outro funcionário", async () => {
  const tid = "demo-store",
    employee = (await repo.read(tid)).employees[0];
  await repo.command(tid, "employee", {
    ...employee,
    active: true,
    permissions: ["sales.create", "products.write"],
  });
  await repo.switchDemoUser(employee.uid);
  assert.ok(
    (await repo.memberships())
      .find((t) => t.id === tid)
      .member.permissions.includes("products.write"),
  );
  await repo.command(tid, "product", {
    name: "Coca",
    packSize: 6,
    price: 500,
    cost: 300,
    unit: "un",
    packName: "Caixa",
  });
  await repo.switchDemoUser("demo-owner");
  assert.equal((await repo.read(tid)).employees.length, 1);
});
test("contas antigas sem lista de identidades preservam cadastro e histórico", async () => {
  const before = await repo.read("demo-store");
  assert.ok(before.sales.length >= 2);
  await repo.logout();
  await repo.login("lincomdistribuidora@gmail.com", "AdminTeste123!");
  assert.equal(
    (await repo.read("demo-store")).sales.length,
    before.sales.length,
  );
});


test("financeiro cadastra fornecedor e vincula ao lançamento de despesa", async () => {
  await repo.switchDemoUser("demo-owner");
  const tid = "demo-store";
  await repo.command(tid, "financeSupplier", { name: "Companhia de Energia Teste", phone: "27999990000" });
  const supplier = (await repo.read(tid)).suppliers.find((item) => item.name === "Companhia de Energia Teste");
  assert.ok(supplier?.id);
  await repo.command(tid, "entry", {
    description: "Conta de energia elétrica",
    amount: 18590,
    due: "2026-11-20",
    kind: "expense",
    category: "variable",
    status: "planned",
    supplierId: supplier.id,
  });
  const entry = (await repo.read(tid)).entries[0];
  assert.equal(entry.supplierId, supplier.id);
  assert.equal(entry.supplierName, supplier.name);
  assert.equal(entry.category, "variable");
  await assert.rejects(() => repo.command(tid, "entry", {
    description: "Fornecedor inválido",
    amount: 1000,
    due: "2026-11-21",
    kind: "expense",
    category: "fixed",
    status: "planned",
    supplierId: "fornecedor-inexistente",
  }), /Fornecedor não encontrado/);
});
