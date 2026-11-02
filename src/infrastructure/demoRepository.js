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
    user: { uid: "demo-owner", email: "demo@orbita.local" },
    memberships: [
      {
        id: tenantId,
        name: "Meu estabelecimento",
        plan: "free",
        member: {
          uid: "demo-owner",
          name: "Administrador",
          email: "demo@orbita.local",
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
  return JSON.parse(localStorage.getItem(KEY) || "null") || seed();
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
      email: tenant.member.email || "demo@orbita.local",
    });
    for (const e of s.data[tenant.id]?.employees || []) {
      if (e.active !== false)
        accounts.set(e.uid, { uid: e.uid, name: e.name, email: e.email });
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
  /** Abre a demonstração sem cadastrar uma conta real. */
  async login(email = "demo@orbita.local") {
    const s = load();
    const account = accountsFor(s).find(
      (a) => a.email.toLowerCase() === email.toLowerCase(),
    );
    if (!account)
      throw new Error("Usuário de teste não encontrado ou inativo.");
    s.user = account;
    save(s);
    notify(s.user);
    return s.user;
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
    const s = load();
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
      const email = payload.email.trim().toLowerCase();
      const ownerEmail =
        s.memberships.find((t) => t.id === tenantId).member.email ||
        "demo@orbita.local";
      if (email === ownerEmail.toLowerCase())
        throw new Error(
          "O proprietário não pode ser cadastrado como funcionário.",
        );
      const duplicate = d.employees.find(
        (e) => e.email.toLowerCase() === email && e.uid !== payload.uid,
      );
      if (duplicate) throw new Error("Já existe funcionário com esse e-mail.");
      const account = accountsFor(s).find(
        (a) => a.email.toLowerCase() === email,
      );
      const employeeId = payload.uid || payload.id || account?.uid || id();
      const e = { ...payload, email, id: employeeId, uid: employeeId };
      const i = d.employees.findIndex((x) => x.id === e.id);
      if (i < 0) d.employees.push(e);
      else d.employees[i] = e;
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
  reset() {
    localStorage.removeItem(KEY);
    location.reload();
  },
};
