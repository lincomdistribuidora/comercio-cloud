import {
  PLATFORM_ADMIN_EMAIL,
  LOGIN_METHODS,
  normalizeIdentifier,
  employeeIdentifiers,
  validateLoginMethods,
} from "../domain/access.js";
import { createCredential, verifyCredential } from "./localCredentials.js";
import { rolePermissions, can, baseQuantity } from "../domain/policy.js";
const KEY = "orbita-demo-v1";
const listeners = new Set();
/** Publica mudanças na sessão demonstrativa. */
const notify = (user) => listeners.forEach((callback) => callback(user));
/** Gera identificadores locais; o adaptador Firebase usa IDs do servidor. */
const id = () => crypto.randomUUID();
/** Retorna base demonstrativa isolada neste navegador, nunca dados de produção. */
function seed() {
  const tenantId = "demo-store";
  return {
    user: null,
    credentials: {},
    schemaVersion: 3,
    memberships: [
      {
        id: tenantId,
        name: "Meu estabelecimento",
        plan: "free",
        member: {
          uid: "demo-owner",
          name: "Administrador da plataforma",
          email: PLATFORM_ADMIN_EMAIL,
          role: "owner",
          permissions: rolePermissions("owner"),
        },
      },
    ],
    data: {
      [tenantId]: {
        products: [],
        employees: [],
        sales: [],
        movements: [],
        entries: [],
        customers: [],
        suppliers: [],
        settings: {
          name: "Meu estabelecimento",
          sector: "distributor",
          currency: "BRL",
          locale: "pt-BR",
          salePolicy: "automatic",
          loginMethods: ["email", "phone", "username"],
          location: "",
          website: "",
        },
        usage: { commands: 0, writes: 0 },
      },
    },
  };
}
/** Carrega o estado local, recuperando armazenamento ausente. */
function load() {
  const state = JSON.parse(localStorage.getItem(KEY) || "null") || seed();
  state.credentials ||= {};
  // Migra só o administrador demonstrativo conhecido; não promove usuários pelo e-mail.
  for (const tenant of state.memberships) {
    if (tenant.member.uid === "demo-owner")
      tenant.member.email = PLATFORM_ADMIN_EMAIL;
    state.data[tenant.id].settings.loginMethods ||= [
      "email",
      "phone",
      "username",
    ];
  }
  if (state.schemaVersion !== 3) {
    state.schemaVersion = 3;
    state.user = null;
    save(state);
  }
  return state;
}
/** Persiste somente a demonstração local. Não é controle de acesso de produção. */
function save(s) {
  localStorage.setItem(KEY, JSON.stringify(s));
}
/** Resolve o acesso do usuário selecionado, inclusive alterações feitas após o cadastro. */
function membershipFor(s, tenantId) {
  const tenant = s.memberships.find((t) => t.id === tenantId);
  if (!tenant || !s.user) return null;
  if (tenant.member.uid === s.user.uid) return tenant;
  const employee = s.data[tenantId]?.employees.find(
    (e) => e.uid === s.user.uid && e.active !== false,
  );
  if (!employee) return null;
  const { salary, notes, ...member } = employee;
  return { ...tenant, member };
}
/** Lista identidades de teste sem senhas; a troca é uma simulação explícita. */
function accountsFor(s) {
  const accounts = new Map();
  for (const tenant of s.memberships) {
    accounts.set(tenant.member.uid, {
      uid: tenant.member.uid,
      name: tenant.member.name || "Administrador",
      email: tenant.member.email || PLATFORM_ADMIN_EMAIL,
      platformAdmin: tenant.member.uid === "demo-owner",
    });
    for (const e of s.data[tenant.id]?.employees || []) {
      if (e.active !== false)
        accounts.set(e.uid, {
          uid: e.uid,
          name: e.name,
          email: e.email || "",
          phone: e.phone || "",
          username: e.username || "",
          platformAdmin: false,
        });
    }
  }
  return [...accounts.values()];
}
export const demoRepository = {
  /** Observa a sessão demonstrativa sem simular credenciais reais. */
  observe(callback) {
    listeners.add(callback);
    callback(load().user);
    return () => listeners.delete(callback);
  },
  /** Obtém lojas de teste para identificar o escopo no formulário de acesso. */
  async publicTenants() {
    return load().memberships.map((t) => ({ id: t.id, name: t.name }));
  },
  /** Indica se falta definir a primeira senha do administrador local. */
  async localSetupRequired() {
    return !load().credentials["demo-owner"];
  },
  /** Bootstrap local de uso único; privilégio depende do UID reservado, não do formulário. */
  async setupLocalAdmin(password) {
    const credential = await createCredential(password),
      s = load();
    if (s.credentials["demo-owner"])
      throw new Error("Administrador já configurado.");
    s.credentials["demo-owner"] = credential;
    s.user = accountsFor(s).find((a) => a.uid === "demo-owner");
    save(s);
    notify(s.user);
    return s.user;
  },
  /** Login local por identificador + senha, restrito às opções da loja selecionada. */
  async login(identifier, password, { tenantId, method = "email" } = {}) {
    const s = load();
    const value = normalizeIdentifier(method, identifier);
    // Administrador geral entra por e-mail independentemente da política de cada loja.
    let account =
      method === "email" && value === PLATFORM_ADMIN_EMAIL
        ? accountsFor(s).find((a) => a.uid === "demo-owner")
        : null;
    if (!account) {
      const tenant = s.memberships.find((t) => t.id === tenantId),
        data = s.data[tenantId];
      if (!tenant || !data?.settings.loginMethods.includes(method))
        throw new Error(
          "Forma de acesso não habilitada para este estabelecimento.",
        );
      const candidates = [
        tenant.member,
        ...data.employees.filter((e) => e.active !== false),
      ];
      const found = candidates.find(
        (e) => e[method] && normalizeIdentifier(method, e[method]) === value,
      );
      account = found && accountsFor(s).find((a) => a.uid === found.uid);
    }
    if (
      !account ||
      !(await verifyCredential(password, s.credentials[account.uid]))
    )
      throw new Error("Identificador ou senha inválidos.");
    s.user = account;
    save(s);
    notify(account);
    return account;
  },
  async logout() {
    const s = load();
    s.user = null;
    save(s);
    notify(null);
  },
  async resetPassword() {
    throw new Error(
      "Recuperação de senha disponível somente no Firebase real.",
    );
  },
  /** Lista estabelecimentos locais. */
  async memberships() {
    const s = load();
    return s.memberships.map((t) => membershipFor(s, t.id)).filter(Boolean);
  },
  /** Obtém uma cópia dos dados do estabelecimento. */
  async read(tenantId) {
    const s = load();
    const access = membershipFor(s, tenantId);
    if (!access) throw new Error("Sem acesso ao estabelecimento.");
    const data = structuredClone(s.data[tenantId]);
    if (!can(access.member, "employees.manage")) data.employees = [];
    if (!can(access.member, "finance.manage")) data.entries = [];
    if (access.member.role !== "owner") data.usage = {};
    return data;
  },
  /** Executa comandos equivalentes ao backend para testar navegação e regras de domínio. */
  async command(tenantId, action, payload) {
    let credential;
    if (action === "employee" && payload.password)
      credential = await createCredential(payload.password);
    const s = load();
    if (!s.user) throw new Error("Entre na sua conta.");
    if (action === "onboard") {
      const tid = id();
      s.memberships.push({
        id: tid,
        name: payload.name,
        plan: "free",
        member: {
          uid: s.user.uid,
          name: s.user.name || "Administrador",
          email: s.user.email,
          role: "owner",
          permissions: rolePermissions("owner"),
        },
      });
      s.data[tid] = structuredClone(seed().data["demo-store"]);
      s.data[tid].settings.name = payload.name;
      save(s);
      return tid;
    }
    const access = membershipFor(s, tenantId);
    if (!access) throw new Error("Sem acesso ao estabelecimento.");
    const d = s.data[tenantId],
      member = access.member;
    const need = (p) => {
      if (!can(member, p)) throw new Error("Sem permissão.");
    };
    if (action === "product") {
      need("products.write");
      const old = d.products.find((x) => x.id === payload.id);
      if (old) Object.assign(old, payload, { stock: old.stock });
      else d.products.push({ ...payload, id: id(), stock: 0 });
    }
    if (action === "movement") {
      need("stock.adjust");
      const p = d.products.find((x) => x.id === payload.productId);
      const amount = baseQuantity(
        payload.quantity,
        payload.pack === "package" ? p.packSize : 1,
      );
      if (p.stock + amount > 1e12) throw new Error("Limite de estoque.");
      p.stock += amount;
      d.movements.unshift({
        id: id(),
        product: p.name,
        delta: amount,
        reason: payload.reason,
        date: new Date().toISOString(),
      });
    }
    if (action === "sale") {
      need("sales.create");
      const p = d.products.find((x) => x.id === payload.productId),
        quantity = baseQuantity(
          payload.quantity,
          payload.pack === "package" ? p.packSize : 1,
        );
      if (p.stock < quantity) throw new Error("Estoque insuficiente.");
      if (payload.payment === "credit" && !payload.customerId)
        throw new Error("Selecione um cliente para venda a receber.");
      const pending =
        d.settings.salePolicy === "approval" && !can(member, "sales.approve");
      const sale = {
        id: id(),
        productId: p.id,
        product: p.name,
        quantity,
        total: p.price * quantity,
        status: pending ? "pending" : "completed",
        date: new Date().toISOString(),
        customerId: payload.customerId || "",
        payment: payload.payment,
      };
      d.sales.unshift(sale);
      if (!pending) {
        p.stock -= quantity;
        d.movements.unshift({
          id: id(),
          product: p.name,
          delta: -quantity,
          reason: "Venda",
          date: sale.date,
        });
        d.entries.unshift({
          id: sale.id,
          description: "Venda " + p.name,
          amount: sale.total,
          kind: "income",
          status: payload.payment === "credit" ? "planned" : "paid",
          due: sale.date.slice(0, 10),
          category: "sale",
        });
      }
    }
    if (action === "approve") {
      need("sales.approve");
      const sale = d.sales.find((x) => x.id === payload.id);
      if (sale.status !== "pending") throw new Error("Venda já processada.");
      const p = d.products.find((x) => x.id === sale.productId);
      if (p.stock < sale.quantity) throw new Error("Estoque insuficiente.");
      p.stock -= sale.quantity;
      sale.status = "completed";
      d.movements.unshift({
        id: id(),
        product: p.name,
        delta: -sale.quantity,
        reason: "Venda aprovada",
        date: new Date().toISOString(),
      });
      d.entries.unshift({
        id: sale.id,
        description: "Venda " + p.name,
        amount: sale.total,
        kind: "income",
        status: sale.payment === "credit" ? "planned" : "paid",
        due: sale.date.slice(0, 10),
        category: "sale",
      });
    }
    if (action === "employee") {
      need("employees.manage");
      const identifiers = employeeIdentifiers(payload, d.settings.loginMethods);
      if (identifiers.email === PLATFORM_ADMIN_EMAIL)
        throw new Error("O e-mail do administrador geral é reservado.");
      const existing = payload.uid
        ? d.employees.find((e) => e.uid === payload.uid)
        : null;
      if (payload.uid && !existing)
        throw new Error("Funcionário não encontrado.");
      const employeeId = existing?.uid || id();
      for (const method of LOGIN_METHODS) {
        if (!identifiers[method]) continue;
        if (
          s.memberships.find((t) => t.id === tenantId).member[method] &&
          normalizeIdentifier(
            method,
            s.memberships.find((t) => t.id === tenantId).member[method],
          ) === identifiers[method]
        )
          throw new Error("Identificador reservado ao proprietário.");
        if (
          d.employees.some(
            (e) =>
              e.uid !== employeeId &&
              e[method] &&
              normalizeIdentifier(method, e[method]) === identifiers[method],
          )
        )
          throw new Error(
            "Já existe funcionário com esse identificador neste estabelecimento.",
          );
      }
      if (!existing && !credential)
        throw new Error("Defina uma senha inicial para o funcionário.");
      if (
        !["seller", "manager"].includes(payload.role) ||
        !Array.isArray(payload.permissions) ||
        payload.permissions.some((p) => !rolePermissions("owner").includes(p))
      )
        throw new Error("Perfil ou permissões inválidos.");
      const e = {
        id: employeeId,
        uid: employeeId,
        name: String(payload.name || "").trim(),
        ...identifiers,
        role: payload.role,
        permissions: [...new Set(payload.permissions)],
        active: payload.active === true,
        salary: payload.salary,
        notes: payload.notes || "",
      };
      if (!e.name) throw new Error("Informe o nome do funcionário.");
      const i = d.employees.findIndex((x) => x.uid === employeeId);
      if (i < 0) d.employees.push(e);
      else d.employees[i] = e;
      if (credential) s.credentials[employeeId] = credential;
    }

    if (action === "entry") {
      need("finance.manage");
      d.entries.unshift({ ...payload, id: id() });
    }
    if (action === "settle") {
      need("finance.manage");
      d.entries.find((e) => e.id === payload.id).status = "paid";
    }
    if (action === "settings") {
      if (member.role !== "owner") throw new Error("Apenas proprietário.");
      if (payload.loginMethods) {
        const methods = validateLoginMethods(payload.loginMethods);
        if (
          d.employees.some(
            (e) => e.active !== false && !methods.some((m) => e[m]),
          )
        )
          throw new Error(
            "Há funcionário ativo sem identificador nas opções selecionadas. Atualize o cadastro antes de desabilitar esse acesso.",
          );
      }
      d.settings = { ...d.settings, ...payload };
      s.memberships.find((x) => x.id === tenantId).name = d.settings.name;
    }
    if (action === "customer" || action === "supplier") {
      need("sales.create");
      d[action === "customer" ? "customers" : "suppliers"].push({
        ...payload,
        id: id(),
      });
    }
    d.usage.commands++;
    d.usage.writes++;
    save(s);
    return true;
  },
  /** Visão global local: somente o UID reservado do operador pode listar empresas. */
  async platform() {
    const s = load();
    if (s.user?.uid !== "demo-owner")
      throw new Error("Acesso exclusivo do administrador da plataforma.");
    return s.memberships.map((t) => ({
      id: t.id,
      name: t.name,
      plan: t.plan,
      ...s.data[t.id].usage,
      employees: s.data[t.id].employees.length,
    }));
  },
  /** Valida capacidade antes de acessar arquivos; local não substitui regras de produção. */
  async assertFileAccess(tenantId) {
    const access = membershipFor(load(), tenantId);
    if (!can(access?.member, "files.manage"))
      throw new Error("Sem permissão para arquivos.");
  },
  /** Oferece somente identidades locais; nunca é exposto pelo adaptador Firebase. */
  async demoAccounts() {
    return accountsFor(load());
  },
  /** Troca sessão de teste e notifica o shell, que recarrega escopo e capacidades. */
  async switchDemoUser(uid) {
    const s = load(),
      account = accountsFor(s).find((a) => a.uid === uid);
    if (!account) throw new Error("Usuário inativo ou não encontrado.");
    s.user = account;
    save(s);
    notify(account);
    return account;
  },
  /** Apaga apenas dados demonstrativos deste navegador. */
  async reset() {
    await new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase("orbita-files-v1");
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () =>
        reject(new Error("Feche outras abas para limpar os arquivos locais."));
    });
    localStorage.removeItem(KEY);
    location.reload();
  },
};
