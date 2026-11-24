import { test } from "node:test";
import assert from "node:assert/strict";
import { demoRepository as repo } from "../src/infrastructure/demoRepository.js";
const state = new Map();
globalThis.localStorage = {
  getItem: (k) => state.get(k) || null,
  setItem: (k, v) => state.set(k, v),
  removeItem: (k) => state.delete(k),
};
const password = "LojaTeste123!";
async function owner(email = "ana@loja.test", companyName = "Loja da Ana") {
  return repo.registerOwner({
    name: "Ana Silva",
    email,
    password,
    companyName,
  });
}
test("cliente cria conta e empresa Free sem configurar administrador global", async () => {
  state.clear();
  const id = await owner();
  assert.equal(await repo.localSetupRequired(), true);
  const list = await repo.memberships();
  assert.equal(list.length, 1);
  assert.equal(list[0].id, id);
  assert.equal(list[0].plan, "free");
  assert.equal(list[0].member.role, "owner");
  await assert.rejects(() => repo.platform(), /administrador/);
  await repo.logout();
  const user = await repo.login("ANA@LOJA.TEST", password, { tenantId: id });
  assert.equal(user.platformAdmin, false);
});
test("proprietário cria filial e nova empresa, com estoque e equipe separados", async () => {
  state.clear();
  const company = await owner();
  await repo.command(company, "product", {
    name: "Coca",
    price: 500,
    packSize: 12,
    unit: "un",
  });
  const branch = await repo.command(company, "createEstablishment", {
    name: "Filial Centro",
    parentTenantId: company,
  });
  const other = await repo.command(company, "createEstablishment", {
    name: "Outra Empresa",
  });
  const rows = await repo.ownedEstablishments();
  assert.equal(rows.length, 3);
  assert.equal(rows.find((x) => x.id === branch).companyId, company);
  assert.equal(rows.find((x) => x.id === branch).parentTenantId, company);
  assert.equal(rows.find((x) => x.id === other).parentTenantId, null);
  assert.equal((await repo.read(branch)).products.length, 0);
  assert.equal((await repo.read(company)).products.length, 1);
  assert.equal((await repo.read(branch)).employees.length, 0);
});

test("edição da empresa persiste nome, segmento, módulos e localização na lista gerenciada", async () => {
  state.clear();
  const tid = await owner();
  await repo.command(tid, "settings", {
    name: "Imobiliária Horizonte",
    sectors: ["real_estate_agent"],
    modules: ["customers", "team", "finance", "reports", "website", "property_management"],
    currency: "BRL",
    location: "Vitória - ES",
    website: "",
    salePolicy: "automatic",
    allowNegativeStock: false,
  });
  const updated = (await repo.ownedEstablishments()).find((row) => row.id === tid);
  assert.equal(updated.name, "Imobiliária Horizonte");
  assert.deepEqual(updated.sectors, ["real_estate_agent"]);
  assert.ok(updated.enabledModules.includes("property_management"));
  assert.equal(updated.enabledModules.includes("stock"), false);
  assert.equal(updated.location, "Vitória - ES");
});

test("outro proprietário não lista ou acessa empresa e não cria filial nela", async () => {
  state.clear();
  const ana = await owner();
  const bia = await owner("bia@loja.test", "Loja da Bia");
  assert.deepEqual(
    (await repo.ownedEstablishments()).map((x) => x.id),
    [bia],
  );
  await assert.rejects(() => repo.read(ana), /Sem acesso/);
  await assert.rejects(
    () =>
      repo.command(bia, "createEstablishment", {
        name: "Filial indevida",
        parentTenantId: ana,
      }),
    /sem permissão/,
  );
});
test("e-mail reservado, duplicado e nome vazio recusam cadastro sem criar empresa", async () => {
  state.clear();
  await owner();
  const before = (await repo.publicTenants()).length;
  await assert.rejects(() => owner("ANA@loja.test"), /Já existe/);
  await assert.rejects(
    () => owner("lincomdistribuidora@gmail.com"),
    /reservado/,
  );
  await assert.rejects(() => owner("nova@loja.test", ""), /nome/);
  assert.equal((await repo.publicTenants()).length, before);
});
test("funcionário não pode criar filial nem cadastrar empresa pelo comando administrativo", async () => {
  state.clear();
  const tid = await owner();
  await repo.command(tid, "employee", {
    name: "Gabriel",
    username: "gabriel",
    role: "seller",
    permissions: ["sales.create"],
    salary: 0,
    active: true,
    password,
  });
  const g = (await repo.demoAccounts()).find((a) => a.username === "gabriel");
  await repo.switchDemoUser(g.uid);
  await assert.rejects(
    () => repo.command(tid, "createEstablishment", { name: "Outra loja" }),
    /proprietário/,
  );
});
test("funcionário legado exige senha inicial e depois entra sem perder o UID", async () => {
  state.clear();
  await repo.setupLocalAdmin(password);
  const data = JSON.parse(state.get("orbita-demo-v1"));
  data.data["demo-store"].employees.push({
    id: "legado",
    uid: "legado",
    name: "Gabriel",
    email: "gabriel@email.com",
    role: "seller",
    permissions: ["sales.create"],
    active: true,
    salary: 150000,
  });
  state.set("orbita-demo-v1", JSON.stringify(data));
  const legacy = (await repo.read("demo-store")).employees[0];
  assert.equal(legacy.hasLocalPassword, false);
  await assert.rejects(
    () => repo.command("demo-store", "employee", { ...legacy, password: "" }),
    /senha inicial/,
  );
  await repo.command("demo-store", "employee", {
    ...legacy,
    username: "gabriel",
    password,
  });
  const ready = (await repo.read("demo-store")).employees[0];
  assert.equal(ready.uid, "legado");
  assert.equal(ready.hasLocalPassword, true);
  await repo.logout();
  assert.equal(
    (
      await repo.login("gabriel", password, {
        tenantId: "demo-store",
        method: "username",
      })
    ).uid,
    "legado",
  );
});
