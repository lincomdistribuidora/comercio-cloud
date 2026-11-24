import { test } from "node:test";
import assert from "node:assert/strict";
import { createDemoRepository } from "../src/infrastructure/demoRepository.js";
import {
  publicMenus,
  menuStatus,
  validateMenu,
  publicMenuImage,
} from "../src/domain/menus.js";
import { validateBackup } from "../src/domain/backup.js";
const item = (extra = {}) => ({
  id: crypto.randomUUID(),
  name: "Cerveja",
  description: "Gelada",
  category: "Bebidas",
  price: 700,
  stock: null,
  productId: "",
  imageId: "",
  active: true,
  ...extra,
});
const menu = (extra = {}) => ({
  id: crypto.randomUUID(),
  name: "Bebidas",
  description: "Nosso cardápio",
  active: true,
  startAt: "",
  endAt: "",
  layout: "grid",
  stockDisplay: "hidden",
  coverImageId: "",
  items: [item()],
  ...extra,
});
test("publicação por período é calculada sem tarefas agendadas e estoque fica oculto por padrão", () => {
  const now = Date.parse("2026-11-03T15:00:00Z"),
    products = [
      {
        id: "private",
        name: "Privado",
        stock: 7,
        cost: 100,
        supplier: "Fornecedor",
      },
    ];
  const live = menu({ items: [item({ productId: "private" })] }),
    future = menu({ startAt: "2026-11-04T00:00:00Z" }),
    ended = menu({ endAt: "2026-11-03T15:00:00Z" }),
    inactive = menu({ active: false });
  assert.equal(menuStatus(future, now), "scheduled");
  assert.equal(menuStatus(ended, now), "expired");
  assert.equal(menuStatus(live, now), "live");
  const visible = publicMenus(
    { menus: [live, future, ended, inactive], products },
    now,
  );
  assert.equal(visible.length, 1);
  assert.equal(visible[0].items[0].stock, undefined);
  assert.equal(visible[0].items[0].productId, undefined);
  assert.ok(!JSON.stringify(visible).includes("Fornecedor"));
  live.stockDisplay = "quantity";
  assert.equal(
    publicMenus({ menus: [live], products }, now)[0].items[0].stock,
    7,
  );
  products[0].stock = 0;
  assert.equal(
    publicMenus({ menus: [live], products }, now)[0].items[0].availability,
    "unavailable",
  );
  products[0].archived = true;
  assert.equal(publicMenus({ menus: [live], products }, now).length, 0);
  assert.throws(() =>
    validateMenu(
      menu({ startAt: "2026-11-05", endAt: "2026-11-03" }),
      products,
    ),
  );
  assert.throws(() =>
    validateMenu(
      menu({ items: [item({ productId: "other-store" })] }),
      products,
    ),
  );
  const id = crypto.randomUUID(),
    photo = menu({ coverImageId: id, endAt: "2026-11-03T15:00:00Z" });
  assert.equal(
    publicMenuImage({ menus: [photo], products: [] }, id, now),
    false,
  );
});
test("cardápios isolados, sem limite comercial de cadastro e sem movimentar estoque; revisão e backup", async () => {
  let encoded = null;
  const repo = createDemoRepository({
    getItem: () => encoded,
    setItem: (_, v) => (encoded = v),
  });
  await repo.registerOwner({
    name: "Lincoln",
    email: "menu@teste.com",
    password: "MenuTeste123!",
    companyName: "Play Bebidas",
  });
  const tid = (await repo.memberships())[0].id;
  await repo.command(tid, "product", {
    name: "Produto",
    unit: "un",
    price: 700,
    cost: 100,
    packSize: 1,
    packName: "Unidade",
    minStock: 0,
  });
  const product = (await repo.read(tid)).products[0],
    m = menu({ items: [item({ productId: product.id })] });
  await repo.command(tid, "menuSave", { ...m, expectedVersion: 0 });
  for (let i = 0; i < 25; i++)
    await repo.command(tid, "menuSave", {
      ...menu({ name: "Menu " + i }),
      expectedVersion: 0,
    });
  const d = await repo.read(tid);
  assert.equal(d.menus.length, 26);
  assert.equal(d.products[0].stock, 0);
  assert.equal(d.sales.length, 0);
  assert.equal(d.movements.length, 0);
  await assert.rejects(
    () => repo.command(tid, "menuSave", { ...m, expectedVersion: 0 }),
    /outra sessão/,
  );
  const bk = await repo.exportBackup(tid);
  assert.equal(validateBackup(bk).menus.length, 26);
  await repo.command(tid, "deleteItem", {
    collection: "products",
    id: product.id,
  });
  assert.equal((await repo.read(tid)).products[0].archived, true);
  await repo.command(tid, "employee", {
    name: "Gabriel",
    username: "gabriel",
    role: "seller",
    permissions: ["sales.create"],
    active: true,
    password: "GabrielTeste123!",
  });
  await repo.logout();
  await repo.login("gabriel", "GabrielTeste123!", {
    tenantId: tid,
    method: "username",
  });
  await assert.rejects(() =>
    repo.command(tid, "menuSave", { ...menu(), expectedVersion: 0 }),
  );
  await assert.rejects(() => repo.assertWebsiteAccess(tid));
  assert.deepEqual((await repo.read(tid)).menus, []);
});

test("gerente autorizado gerencia cardápios sem receber permissão de configuração geral", async () => {
  let encoded = null;
  const repo = createDemoRepository({
    getItem: () => encoded,
    setItem: (_, v) => (encoded = v),
  });
  await repo.registerOwner({
    name: "Lincoln",
    email: "manager-menu@teste.com",
    password: "MenuTeste123!",
    companyName: "Loja",
  });
  const tid = (await repo.memberships())[0].id;
  await repo.command(tid, "employee", {
    name: "Gerente",
    username: "gerente",
    role: "manager",
    permissions: ["website.manage"],
    active: true,
    password: "GerenteTeste123!",
  });
  await repo.logout();
  await repo.login("gerente", "GerenteTeste123!", {
    tenantId: tid,
    method: "username",
  });
  await repo.command(tid, "menuSave", { ...menu(), expectedVersion: 0 });
  assert.equal((await repo.read(tid)).menus.length, 1);
  await assert.rejects(() => repo.command(tid, "settings", { name: "Outra" }));
  const stored = (await repo.read(tid)).menus[0];
  await repo.command(tid, "menuDelete", {
    id: stored.id,
    expectedVersion: stored.version,
    confirmName: stored.name,
  });
  assert.equal((await repo.read(tid)).menus.length, 0);
});
