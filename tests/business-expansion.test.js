import { test } from "node:test";
import assert from "node:assert/strict";
import { demoRepository as repo } from "../src/infrastructure/demoRepository.js";
import {
  productRecommendations,
  searchProducts,
} from "../src/domain/productDiscovery.js";
import { replenishment } from "../src/domain/procurement.js";
import { commercialAnalytics } from "../src/domain/commercialAnalytics.js";
const storage = new Map();
globalThis.localStorage = {
  getItem: (k) => storage.get(k) || null,
  setItem: (k, v) => storage.set(k, v),
};
async function setup() {
  storage.clear();
  await repo.setupLocalAdmin("AdminTeste123!");
}
const store = "demo-store";

test("proprietário entra sem loja; funcionário somente pelo escopo correto e arquivo preserva dados", async () => {
  await setup();
  await repo.registerOwner({
    name: "Cliente Real",
    email: "real@example.com",
    password: "SenhaTeste123!",
    companyName: "Play Bebidas",
  });
  const real = (await repo.memberships())[0];
  await repo.command(real.id, "employee", {
    name: "Gabriel",
    username: "gabriel",
    password: "Gabriel123!",
    role: "seller",
    active: true,
    permissions: ["sales.create"],
  });
  const path = (await repo.ownedEstablishments())[0].loginPath;
  assert.match(path, /^\/real\/play-bebidas\/login$/);
  await repo.logout();
  await assert.rejects(
    () => repo.login("gabriel", "Gabriel123!", { method: "username" }),
    /inválidos/,
  );
  await repo.login("gabriel", "Gabriel123!", {
    method: "username",
    tenantId: real.id,
  });
  await assert.rejects(
    () =>
      repo.command(real.id, "archiveEstablishment", {
        id: real.id,
        confirmName: real.name,
      }),
    /proprietário/,
  );
  await repo.logout();
  await repo.login("real@example.com", "SenhaTeste123!");
  const other = await repo.command(real.id, "createEstablishment", {
    name: "Teste",
  });
  await assert.rejects(
    () => repo.command(real.id, "createEstablishment", { name: "Teste" }),
    /já possui/,
  );
  await repo.command(real.id, "archiveEstablishment", {
    id: other,
    confirmName: "Teste",
  });
  assert.equal((await repo.memberships()).length, 1);
  assert.ok(
    (await repo.ownedEstablishments()).find((t) => t.id === other).archived,
  );
  await repo.command(real.id, "archiveEstablishment", {
    id: other,
    confirmName: "Teste",
    reactivate: true,
  });
  assert.equal((await repo.memberships()).length, 2);
});

test("contas com lojas homônimas têm rotas distintas e nenhuma pode arquivar a outra", async () => {
  await setup();
  const old = await repo.command(store, "createEstablishment", {
    name: "Play Bebidas",
  });
  await repo.registerOwner({
    name: "Real",
    email: "real@example.com",
    password: "SenhaTeste123!",
    companyName: "Play Bebidas",
  });
  const current = (await repo.memberships())[0];
  const all = await repo.publicTenants();
  assert.notEqual(
    all.find((t) => t.id === old).path,
    all.find((t) => t.id === current.id).path,
  );
  await assert.rejects(
    () =>
      repo.command(current.id, "archiveEstablishment", {
        id: old,
        confirmName: "Play Bebidas",
      }),
    /proprietário/,
  );
});

test("recomendações sem duplicados usam itens confirmados vinculados ao produto e ignoram arquivados", () => {
  const data = {
    products: Array.from({ length: 12 }, (_, i) => ({
      id: String(i),
      name: i === 0 ? "Água" : "Bebida " + i,
      barcode: "123" + i,
      archived: i === 11,
    })),
    sales: Array.from({ length: 12 }, (_, i) => ({
      id: String(i),
      customerId: i < 6 ? "c" : "other",
      status: "completed",
      date: new Date(2026, 10, i + 1).toISOString(),
      items: [{ productId: String(i), quantity: i + 1 }],
    })),
  };
  const result = productRecommendations(data, "c");
  assert.equal(result.favorites.length, 5);
  assert.equal(result.recent.length, 5);
  assert.equal(new Set([...result.favorites, ...result.recent]).size, 10);
  assert.ok(!result.recent.includes("11"));
  assert.equal(searchProducts(data.products, "agua")[0].id, "0");
  assert.equal(searchProducts(data.products, "1231").length, 2);
});

test("entrada de nota converte embalagem, cria despesa única e reimportação não duplica", async () => {
  await setup();
  await repo.command(store, "supplier", { name: "Fornecedor" });
  await repo.command(store, "product", {
    name: "Cerveja",
    price: 500,
    cost: 100,
    packSize: 12,
  });
  let d = await repo.read(store);
  const pid = d.products[0].id,
    sid = d.suppliers[0].id;
  const payload = {
    supplierId: sid,
    number: "123",
    date: "2026-11-03",
    due: "2026-11-10",
    lines: [{ productId: pid, quantity: 3, factor: 12, cost: 3600 }],
    requestId: "nota-123",
  };
  await repo.command(store, "stockReceipt", payload);
  await repo.command(store, "stockReceipt", payload);
  d = await repo.read(store);
  assert.equal(d.products[0].stock, 36);
  assert.equal(d.products[0].cost, 300);
  assert.equal(d.products[0].packSize, 12);
  assert.equal(d.entries.length, 1);
  assert.equal(d.entries[0].amount, 10800);
  assert.equal(d.entries[0].status, "planned");
  assert.equal(d.receipts.length, 1);
  await repo.command(store, "stockReceipt", { ...payload, number: "nota-paga", requestId: "paga", paid: true, due: "2026-12-31" });
  const updated = await repo.read(store);
  assert.equal(updated.entries.find((e) => e.status === "paid").due, payload.date);

  await assert.rejects(
    () =>
      repo.command(store, "stockReceipt", { ...payload, requestId: "another" }),
    /já registrada/,
  );
  const before = localStorage.getItem("orbita-demo-v1");
  await assert.rejects(
    () =>
      repo.command(store, "stockReceipt", {
        ...payload,
        number: "456",
        requestId: "bad",
        lines: [
          ...payload.lines,
          { productId: "missing", quantity: 1, factor: 1, cost: 10 },
        ],
      }),
    /inválido/,
  );
  assert.equal(localStorage.getItem("orbita-demo-v1"), before);
  const { validateBackup } = await import("../src/domain/backup.js");
  assert.ok(validateBackup(await repo.exportBackup(store)).receipts.length);
});

test("reposição compara custos unitários e respeita mínimo, prazo/ciclo e embalagem", () => {
  const product = {
    id: "p",
    stock: 2,
    minStock: 10,
    supplierOffers: [
      {
        supplierId: "a",
        cost: 1200,
        packSize: 12,
        leadDays: 2,
        frequencyDays: 7,
      },
      {
        supplierId: "b",
        cost: 800,
        packSize: 4,
        leadDays: 1,
        frequencyDays: 7,
      },
    ],
  };
  const data = {
    suppliers: [{ id: "a" }, { id: "b" }],
    sales: [
      {
        status: "completed",
        date: "2026-11-01T12:00:00Z",
        items: [{ productId: "p", quantity: 60 }],
      },
    ],
  };
  const result = replenishment(data, product, new Date("2026-11-03T12:00:00Z"));
  assert.equal(result.offers[0].supplierId, "a");
  assert.equal(result.offers[0].target, 18);
  assert.equal(result.offers[0].packages, 2);
  assert.equal(result.offers[0].purchaseUnits, 24);
  assert.equal(result.minimum, 8);
});

test("financeiro inclui vendas importadas no mês sem transformar histórico ou recebimento em caixa novo", () => {
  const data = {
    sales: [
      {
        status: "completed",
        historical: true,
        date: "2026-10-02T12:00:00Z",
        total: 5000,
      },
      {
        status: "completed",
        legacyPaymentOnly: true,
        date: "2026-10-03T12:00:00Z",
        total: 2000,
      },
      { status: "pending", date: "2026-10-02T12:00:00Z", total: 9000 },
    ],
    entries: [
      { kind: "expense", category: "fixed", due: "2026-10-01", amount: 1000 },
    ],
  };
  const result = commercialAnalytics(data, "2026-10");
  assert.equal(result.total, 5000);
  assert.equal(result.count, 1);
  assert.equal(result.historical, 5000);
  assert.equal(result.fixed, 1000);
  assert.equal(data.entries.length, 1);
});

test("condições de fornecedores e aparência validam escopo e preservam configurações antigas", async () => {
  await setup();
  await repo.command(store, "product", {
    name: "Coca",
    price: 1000,
    packSize: 12,
  });
  await repo.command(store, "supplier", { name: "Fornecedor A" });
  let d = await repo.read(store);
  await repo.command(store, "supplierOffer", {
    productId: d.products[0].id,
    supplierId: d.suppliers[0].id,
    cost: 3000,
    packSize: 12,
    frequencyDays: 7,
    leadDays: 2,
    expectedDate: "2026-11-10",
  });
  await repo.command(store, "settings", {
    ...d.settings,
    backgroundColor: "#223355",
    accountSlug: "lincom",
    storeSlug: "loja",
  });
  d = await repo.read(store);
  assert.equal(d.products[0].supplierOffers.length, 1);
  assert.equal(d.subscription.storeAccess.path, "/lincom/loja/login");
  assert.equal(d.settings.backgroundColor, "#223355");
  await assert.rejects(
    () =>
      repo.command(store, "settings", {
        backgroundColor: "url(javascript:bad)",
      }),
    /Cor inválida/,
  );
  await repo.command(store, "employee", {
    name: "Vendedor",
    username: "seller",
    password: "Seller123!",
    role: "seller",
    active: true,
    permissions: ["sales.create"],
  });
  await repo.logout();
  await repo.login("seller", "Seller123!", {
    method: "username",
    tenantId: store,
  });
  await assert.rejects(
    () => repo.assertProductAccess(store, true),
    /Sem permissão/,
  );
  await assert.rejects(
    () =>
      repo.command(store, "productImage", {
        id: d.products[0].id,
        imageId: "inventada",
      }),
    /Sem permissão/,
  );
  await assert.rejects(
    () => repo.command(store, "stockReceipt", {}),
    /Sem permissão/,
  );
  await assert.rejects(
    () => repo.command(store, "settings", { backgroundColor: "#112233" }),
    /proprietário/,
  );
});
