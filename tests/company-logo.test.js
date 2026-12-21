import { test } from "node:test";
import assert from "node:assert/strict";
import { createDemoRepository } from "../src/infrastructure/demoRepository.js";

test("logo pertence à unidade e só seu proprietário pode alterá-la; backup preserva referência", async () => {
  let stored = null;
  const repo = createDemoRepository({
    getItem: () => stored,
    setItem: (_, value) => (stored = value),
  });
  await repo.registerOwner({
    name: "Lincoln",
    email: "logo@teste.com",
    password: "LogoTeste123!",
    companyName: "Play Bebidas",
  });
  const first = (await repo.memberships())[0].id;
  await repo.command(first, "createEstablishment", { name: "Outra loja" });
  const second = (await repo.memberships()).find((t) => t.id !== first).id;
  const logo = crypto.randomUUID();
  await repo.command(first, "companyLogo", { logoId: logo });
  await repo.assertLogoAccess(first, false, logo);
  await assert.rejects(() => repo.assertLogoAccess(second, false, logo));
  assert.equal((await repo.read(second)).settings.logoId, undefined);
  assert.equal((await repo.exportBackup(first)).data.settings.logoId, logo);
  await assert.rejects(() =>
    repo.command(first, "settings", { logoId: "../fora" }),
  );
  await repo.command(first, "employee", {
    name: "Gabriel",
    username: "gabriel",
    role: "seller",
    permissions: ["sales.create"],
    active: true,
    password: "GabrielTeste123!",
  });
  await repo.logout();
  await repo.login("gabriel", "GabrielTeste123!", {
    tenantId: first,
    method: "username",
  });
  await repo.assertLogoAccess(first, false, logo);
  await assert.rejects(() => repo.assertLogoAccess(first, true));
  await assert.rejects(() => repo.command(first, "companyLogo", { logoId: "" }));
  await repo.logout();
  await assert.rejects(() => repo.assertLogoAccess(first, false, logo));
  await repo.login("logo@teste.com", "LogoTeste123!");
  await repo.command(first, "companyLogo", { logoId: "" });
  assert.equal((await repo.read(first)).settings.logoId, "");
});
