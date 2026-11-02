import { test } from "node:test";
import assert from "node:assert/strict";
import { demoRepository as repo } from "../src/infrastructure/demoRepository.js";
import {
  normalizeIdentifier,
  validateLoginMethods,
} from "../src/domain/access.js";
const values = new Map();
globalThis.localStorage = {
  getItem: (k) => values.get(k) || null,
  setItem: (k, v) => values.set(k, v),
  removeItem: (k) => values.delete(k),
};
const key = "orbita-demo-v1";
const employee = {
  name: "Gabriel",
  username: "Gabriel.vendas",
  phone: "+55 (27) 99999-9999",
  email: "gabriel@loja.test",
  salary: 150000,
  role: "seller",
  permissions: ["sales.create"],
  active: true,
  notes: "Privado",
  password: "SenhaTeste123!",
};
async function setup() {
  values.clear();
  await repo.setupLocalAdmin("AdminTeste123!");
  await repo.command("demo-store", "employee", employee);
  return (await repo.demoAccounts()).find(
    (a) => a.username === "gabriel.vendas",
  );
}
test("normalização consistente, username e telefone internacional válidos", () => {
  assert.equal(
    normalizeIdentifier("email", " GABRIEL@LOJA.TEST "),
    "gabriel@loja.test",
  );
  assert.equal(
    normalizeIdentifier("username", "Gabriel.vendas"),
    "gabriel.vendas",
  );
  assert.equal(
    normalizeIdentifier("phone", "+55 (27) 99999-9999"),
    "+5527999999999",
  );
  assert.throws(() => normalizeIdentifier("phone", "27999999999"));
  assert.throws(() => normalizeIdentifier("username", "ab"));
  assert.throws(() => validateLoginMethods([]));
});
test("três identificadores autenticam a mesma identidade com senha local", async () => {
  const gabriel = await setup();
  for (const [method, identifier] of [
    ["email", "GABRIEL@LOJA.TEST"],
    ["username", "gabriel.vendas"],
    ["phone", "+5527999999999"],
  ]) {
    await repo.logout();
    assert.equal(
      (
        await repo.login(identifier, "SenhaTeste123!", {
          method,
          tenantId: "demo-store",
        })
      ).uid,
      gabriel.uid,
    );
    assert.equal((await repo.memberships())[0].member.role, "seller");
    assert.equal((await repo.read("demo-store")).employees.length, 0);
    await assert.rejects(() => repo.platform(), /administrador/);
  }
});
test("senha não vaza para cadastro e senha incorreta é recusada", async () => {
  await setup();
  const state = JSON.parse(values.get(key));
  assert.ok(state.credentials["demo-owner"].salt);
  assert.equal(state.credentials["demo-owner"].algorithm, "PBKDF2-SHA256");
  assert.equal(state.data["demo-store"].employees[0].password, undefined);
  assert.ok(!values.get(key).includes("SenhaTeste123!"));
  await repo.logout();
  await assert.rejects(
    () =>
      repo.login("gabriel.vendas", "Errada123!", {
        method: "username",
        tenantId: "demo-store",
      }),
    /inválidos/,
  );
});
test("política do proprietário bloqueia método desabilitado sem alterar os outros", async () => {
  await setup();
  await repo.command("demo-store", "settings", { loginMethods: ["username"] });
  await repo.logout();
  await assert.rejects(
    () =>
      repo.login("gabriel@loja.test", "SenhaTeste123!", {
        method: "email",
        tenantId: "demo-store",
      }),
    /não habilitada/,
  );
  await repo.login("GABRIEL.VENDAS", "SenhaTeste123!", {
    method: "username",
    tenantId: "demo-store",
  });
  await assert.rejects(
    () => repo.command("demo-store", "settings", { loginMethods: ["email"] }),
    /proprietário/,
  );
  await repo.logout();
  assert.equal(
    (await repo.login("lincomdistribuidora@gmail.com", "AdminTeste123!"))
      .platformAdmin,
    true,
  );
});
test("sem e-mail é permitido, duplicidade é recusada por loja e UID fica estável", async () => {
  const gabriel = await setup();
  await repo.command("demo-store", "employee", {
    ...employee,
    email: "",
    uid: gabriel.uid,
    password: "",
  });
  assert.equal((await repo.read("demo-store")).employees[0].uid, gabriel.uid);
  await assert.rejects(
    () =>
      repo.command("demo-store", "employee", {
        ...employee,
        email: "outra@loja.test",
      }),
    /identificador/,
  );
  const tid = await repo.command(null, "onboard", { name: "Outra loja" });
  await repo.command(tid, "employee", { ...employee, email: "" });
  await repo.logout();
  const other = await repo.login("gabriel.vendas", "SenhaTeste123!", {
    method: "username",
    tenantId: tid,
  });
  assert.notEqual(other.uid, gabriel.uid);
  assert.equal((await repo.memberships()).length, 1);
  await assert.rejects(() => repo.read("demo-store"), /Sem acesso/);
});
test("não permite política que deixe funcionário ativo sem identificador", async () => {
  const g = await setup();
  await repo.command("demo-store", "employee", {
    ...employee,
    uid: g.uid,
    email: "",
    phone: "",
    password: "",
  });
  await assert.rejects(
    () => repo.command("demo-store", "settings", { loginMethods: ["email"] }),
    /funcionário ativo/,
  );
  assert.ok(
    (await repo.read("demo-store")).settings.loginMethods.includes("username"),
  );
});
test("inativo não entra e redefinição de senha invalida a anterior", async () => {
  const g = await setup();
  await repo.command("demo-store", "employee", {
    ...employee,
    uid: g.uid,
    active: false,
  });
  await repo.logout();
  await assert.rejects(
    () =>
      repo.login("gabriel.vendas", "SenhaTeste123!", {
        method: "username",
        tenantId: "demo-store",
      }),
    /inválidos/,
  );
  await repo.login("lincomdistribuidora@gmail.com", "AdminTeste123!");
  await repo.command("demo-store", "employee", {
    ...employee,
    uid: g.uid,
    password: "NovaSenha123!",
  });
  await repo.logout();
  await assert.rejects(
    () =>
      repo.login("gabriel.vendas", "SenhaTeste123!", {
        method: "username",
        tenantId: "demo-store",
      }),
    /inválidos/,
  );
  assert.equal(
    (
      await repo.login("gabriel.vendas", "NovaSenha123!", {
        method: "username",
        tenantId: "demo-store",
      })
    ).uid,
    g.uid,
  );
});
test("e-mail reservado não promove funcionário e bootstrap só funciona uma vez", async () => {
  await setup();
  await assert.rejects(
    () =>
      repo.command("demo-store", "employee", {
        ...employee,
        email: "lincomdistribuidora@gmail.com",
      }),
    /reservado/,
  );
  await assert.rejects(
    () => repo.setupLocalAdmin("OutraSenha123!"),
    /já configurado/,
  );
});
test("migração preserva histórico anterior e solicita senha do administrador", async () => {
  values.clear();
  values.set(
    key,
    JSON.stringify({
      user: { uid: "demo-owner", email: "demo@orbita.local" },
      memberships: [
        {
          id: "old",
          name: "Loja antiga",
          plan: "free",
          member: {
            uid: "demo-owner",
            role: "owner",
            email: "demo@orbita.local",
          },
        },
      ],
      data: {
        old: {
          settings: { name: "Loja antiga" },
          employees: [],
          products: [{ id: "coca" }],
          sales: [],
          usage: { commands: 3, writes: 5 },
        },
      },
    }),
  );
  assert.equal(await repo.localSetupRequired(), true);
  await repo.setupLocalAdmin("AdminTeste123!");
  assert.equal((await repo.read("old")).products[0].id, "coca");
  assert.equal(
    (await repo.demoAccounts())[0].email,
    "lincomdistribuidora@gmail.com",
  );
});
