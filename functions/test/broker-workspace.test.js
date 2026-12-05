import test from "node:test";
import assert from "node:assert/strict";
import { workspaceSnapshot } from "../src/workspace.js";
import { MemoryFirestore } from "./memoryFirestore.js";

test("corretor recebe somente clientes e imóveis atribuídos ao próprio usuário", async () => {
  const db = new MemoryFirestore();
  db.seed("tenants/tenant-a", {
    ownerUid: "owner",
    name: "Imobiliária de teste",
    sectors: ["real_estate_agent"],
    enabledModules: ["customers", "team", "finance", "reports", "website", "property_management"],
  });
  db.seed("tenants/tenant-a/members/broker-a", {
    active: true,
    role: "broker",
    name: "Vanessa",
    permissions: ["customers.manage", "properties.manage"],
  });
  db.seed("tenants/tenant-a/customers/customer-own", {
    name: "Cliente da Vanessa",
    brokerUid: "broker-a",
    createdAt: new Date(),
  });
  db.seed("tenants/tenant-a/customers/customer-other", {
    name: "Cliente de outro corretor",
    brokerUid: "broker-b",
    createdAt: new Date(),
  });
  db.seed("tenants/tenant-a/properties/property-own", {
    title: "Imóvel da Vanessa",
    brokerUid: "broker-a",
    createdAt: new Date(),
  });
  db.seed("tenants/tenant-a/properties/property-other", {
    title: "Imóvel de outro corretor",
    brokerUid: "broker-b",
    createdAt: new Date(),
  });

  const meter = { firestoreReads: 0 };
  const customerSnapshot = await workspaceSnapshot(
    db,
    {
      auth: { uid: "broker-a" },
      data: { tenantId: "tenant-a", page: "customers" },
    },
    meter,
  );
  const propertySnapshot = await workspaceSnapshot(
    db,
    {
      auth: { uid: "broker-a" },
      data: { tenantId: "tenant-a", page: "properties" },
    },
    meter,
  );

  assert.deepEqual(
    customerSnapshot.customers.map((item) => item.id),
    ["customer-own"],
  );
  assert.deepEqual(
    propertySnapshot.properties.map((item) => item.id),
    ["property-own"],
  );
});
