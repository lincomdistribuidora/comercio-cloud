import { test } from "node:test";
import assert from "node:assert/strict";
import { demoRepository as repo } from "../src/infrastructure/demoRepository.js";
import { PLANS } from "../src/domain/plans.js";
import { financeSummary, cashSeries } from "../src/domain/financeInsights.js";
const storage = new Map();
globalThis.localStorage = {
  getItem: (k) => storage.get(k) || null,
  setItem: (k, v) => storage.set(k, v),
};
async function setup() {
  storage.clear();
  await repo.setupLocalAdmin("AdminTeste123!");
}
const employee = (n) => ({
  name: "Pessoa " + n,
  username: "pessoa" + n,
  role: "seller",
  permissions: ["sales.create"],
  active: true,
  password: "PessoaTeste123!",
});
test("catálogo mensal e recursos: Free financeiro, pagos gráficos, IA planejada", () => {
  assert.deepEqual(
    Object.values(PLANS).map((p) => p.monthlyPrice),
    [0, 4990, 9990, 14990],
  );
  assert.equal(PLANS.free.advancedCharts, false);
  assert.equal(PLANS.premium.aiPlanned, true);
});
test("Básico limita unidades e funcionários, preserva edição, inatividade libera vaga", async () => {
  await setup();
  await repo.command("demo-store", "setPlan", {
    tenantId: "demo-store",
    plan: "basic",
  });
  await repo.command("demo-store", "employee", employee(1));
  const first = (await repo.read("demo-store")).employees[0];
  await repo.command("demo-store", "employee", { ...first, name: "Editado" });
  await assert.rejects(
    () => repo.command("demo-store", "employee", employee(2)),
    /Limite/,
  );
  await assert.rejects(
    () =>
      repo.command("demo-store", "createEstablishment", {
        name: "Filial",
        parentTenantId: "demo-store",
      }),
    /Limite/,
  );
  await repo.command("demo-store", "employee", { ...first, active: false });
  await repo.command("demo-store", "employee", employee(2));
  await assert.rejects(
    () => repo.command("demo-store", "employee", { ...first, active: true }),
    /Limite/,
  );
  assert.equal((await repo.read("demo-store")).subscription.plan, "basic");
});
test("Profissional soma dez funcionários nas duas unidades; dono não pode mudar plano", async () => {
  await setup();
  await repo.command("demo-store", "setPlan", {
    tenantId: "demo-store",
    plan: "pro",
  });
  const other = await repo.command("demo-store", "createEstablishment", {
    name: "Filial",
    parentTenantId: "demo-store",
  });
  for (let i = 0; i < 10; i++)
    await repo.command(i < 5 ? "demo-store" : other, "employee", employee(i));
  await assert.rejects(
    () => repo.command(other, "employee", employee(11)),
    /Limite/,
  );
  await assert.rejects(
    () =>
      repo.command("demo-store", "createEstablishment", { name: "Terceira" }),
    /Limite/,
  );
  await assert.rejects(
    () =>
      repo.command("demo-store", "setPlan", {
        tenantId: "demo-store",
        plan: "basic",
      }),
    /Limite/,
  );
  assert.equal((await repo.read(other)).subscription.plan, "pro");
  await repo.registerOwner({
    name: "Outra dona",
    email: "outra@teste.com",
    password: "DonaTeste123!",
    companyName: "Outra loja",
  });
  await assert.rejects(
    async () =>
      repo.command((await repo.memberships())[0].id, "setPlan", {
        tenantId: "demo-store",
        plan: "premium",
      }),
    /administrador/,
  );
});
test("caixa separa recebidos de previstos e soma períodos sem dupla contagem", () => {
  const entries = [
    { amount: 1000, kind: "income", status: "paid", due: "2026-11-01" },
    { amount: 400, kind: "expense", status: "paid", due: "2026-11-02" },
    { amount: 800, kind: "income", status: "planned", due: "2026-11-02" },
  ];
  assert.deepEqual(financeSummary(entries), {
    income: 1000,
    expense: 400,
    receivable: 800,
    payable: 0,
  });
  assert.equal(cashSeries(entries, "2026-11").at(-1).balance, 600);
  assert.equal(cashSeries(entries, "2026", true)[10].balance, 600);
});
