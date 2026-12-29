import { validateCompanyThemes } from "../../functions/src/domain/companyThemes.js";
import { cancellationPayments } from "../../functions/src/domain/saleCancellation.js";
import { canEditSale, draftTime } from "../../functions/src/domain/saleAccess.js";
import { anonymousCardAllowed } from "../../functions/src/domain/paymentPrices.js";
import { validateStockEntryReasons } from "../../functions/src/domain/stockReasons.js";
import { productUnitPrice, validatePaymentPrices, paymentChoices, productDiscountEnabled } from "../../functions/src/domain/paymentPrices.js";
import { validateMenu } from "../domain/menus.js";
import { modulesForIndustries } from "../domain/industryCatalog.js";
import {
  validateStorefront,
  publicStoreProjection,
  storefrontPaths,
  STORE_FONTS,
} from "../domain/storefront.js";
import { applyTableCommand } from "../domain/tableCommands.js";
import { prepareReceipt } from "../domain/procurement.js";
import { ensureStoreRoutes, storePath, slug } from "../domain/storeRoutes.js";
import { makeBackup, validateBackup } from "../domain/backup.js";
import {
  findLegacyEntity,
  prepareCompanyImport,
  prepareLegacyImport,
  stockNumber,
} from "../domain/legacyImport.js";
import {
  PLANS,
  planFor,
  accountUsage,
  assertPlanCapacity,
} from "../domain/plans.js";
import { validPayments, reconcileCustomer } from "../domain/customerAccount.js";
import {
  PLATFORM_ADMIN_EMAIL,
  LOGIN_METHODS,
  normalizeIdentifier,
  employeeIdentifiers,
  validateLoginMethods,
} from "../domain/access.js";
import { createCredential, verifyCredential } from "./localCredentials.js";
import { rolePermissions, can, baseQuantity } from "../domain/policy.js";
export function createDemoRepository(localStorage = globalThis.localStorage) {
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
          properties: [],
          employees: [],
          sales: [],
          movements: [],
          entries: [],
          customers: [],
          suppliers: [],
          settings: {
            name: "Meu estabelecimento",
            sector: "distributor",
            sectors: ["distributor"],
            enabledModules: ["products", "sales", "stock", "customers", "suppliers", "team", "finance", "reports", "website", "menus"],
            currency: "BRL",
            locale: "pt-BR",
            salePolicy: "automatic",
            allowNegativeStock: false,
            allowUninvoicedPurchases: true,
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
    state.subscriptions ||= {};
    ensureStoreRoutes(state.memberships);
    // Migra só o administrador demonstrativo conhecido; não promove usuários pelo e-mail.
    for (const tenant of state.memberships) {
      tenant.plan = planFor(state, tenant.member.uid).id;
      tenant.companyId ||= tenant.id;
      tenant.parentTenantId ??= null;
      if (tenant.member.uid === "demo-owner")
        tenant.member.email = PLATFORM_ADMIN_EMAIL;
      state.data[tenant.id].settings.loginMethods ||= [
        "email",
        "phone",
        "username",
      ];
      state.data[tenant.id].settings.allowNegativeStock ??= false;
      state.data[tenant.id].settings.allowUninvoicedPurchases ??= true;
    }
    for (const d of Object.values(state.data)) {
      d.properties ||= [];
      d.tables ||= [];
      d.menus ||= [];
      d.receipts ||= [];
      d.sales ||= [];
      d.entries ||= [];
      d.customers ||= [];
      if (!d.customerLedger) {
        d.customerLedger = [];
        for (const sale of [...d.sales].reverse()) {
          sale.items ||= [
            {
              productId: sale.productId,
              product: sale.product,
              quantity: sale.quantity,
              unitPrice: sale.total / sale.quantity,
              total: sale.total,
            },
          ];
          sale.payments ||=
            sale.payment === "credit"
              ? []
              : [{ method: "cash", amount: sale.total }];
          sale.outstanding =
            sale.status === "completed" && sale.payment === "credit"
              ? sale.total
              : 0;
          if (sale.status === "completed" && sale.customerId) {
            d.customerLedger.push({
              id: "sale-" + sale.id,
              customerId: sale.customerId,
              saleId: sale.id,
              date: sale.date,
              kind: "sale",
              description: "Venda " + sale.product,
              amount: -sale.total,
            });
            if (sale.payments.length)
              d.customerLedger.push({
                id: "payment-" + sale.id,
                customerId: sale.customerId,
                saleId: sale.id,
                date: sale.date,
                kind: "payment",
                description: "Pagamento da venda",
                amount: sale.total,
                payments: sale.payments,
              });
          }
        }
        d.entries = d.entries.filter(
          (e) =>
            !d.sales.some(
              (s) =>
                s.id === e.id &&
                s.payment === "credit" &&
                s.status === "completed",
            ),
        );
        for (const c of d.customers) reconcileCustomer(d, c.id);
      }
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
    s.revision = (s.revision || 0) + 1;
    localStorage.setItem(KEY, JSON.stringify(s));
  }
  /** Resolve o acesso do usuário selecionado, inclusive alterações feitas após o cadastro. */
  function membershipFor(s, tenantId) {
    const tenant = s.memberships.find((t) => t.id === tenantId);
    if (!tenant || tenant.archived || !s.user) return null;
    if (tenant.member.uid === s.user.uid) return tenant;
    const employee = s.data[tenantId]?.employees.find(
      (e) => e.uid === s.user.uid && e.active !== false,
    );
    if (!employee) return null;
    const { salary: _salary, notes: _notes, ...member } = employee;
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
  /** Cria empresa ou filial com dados operacionais próprios e mesmo proprietário. */
  function addEstablishment(state, owner, name, parentId = null, setup = {}) {
    const cleanName = String(name || "").trim();
    if (cleanName.length < 2 || cleanName.length > 120)
      throw new Error("Informe um nome de 2 a 120 caracteres.");
    if (
      state.memberships.some(
        (t) =>
          !t.archived &&
          t.member.uid === owner.uid &&
          t.name.trim().toLowerCase() === cleanName.toLowerCase(),
      )
    )
      throw Error(
        "Você já possui uma empresa com esse nome. Use um nome que identifique a unidade.",
      );
    const parent = parentId
      ? state.memberships.find(
          (t) =>
            t.id === parentId &&
            !t.parentTenantId &&
            t.member.uid === owner.uid,
        )
      : null;
    if (parentId && !parent)
      throw new Error(
        "Empresa não encontrada ou sem permissão para criar filial.",
      );
    assertPlanCapacity(
      planFor(state, owner.uid),
      accountUsage(state, owner.uid),
      "companies",
      1,
    );
    const tenantId = id();
    state.memberships.push({
      id: tenantId,
      name: cleanName,
      companyId: parent?.id || tenantId,
      parentTenantId: parent?.id || null,
      plan: planFor(state, owner.uid).id,
      member: {
        uid: owner.uid,
        name: owner.name,
        email: owner.email,
        role: "owner",
        permissions: rolePermissions("owner"),
      },
    });
    state.data[tenantId] = structuredClone(seed().data["demo-store"]);
    state.data[tenantId].settings.name = cleanName;
    state.data[tenantId].settings.sectors = Array.isArray(setup.sectors) ? setup.sectors : ["distributor"];
    state.data[tenantId].settings.enabledModules = Array.isArray(setup.modules) ? setup.modules : modulesForIndustries(state.data[tenantId].settings.sectors);
    state.data[tenantId].settings.onboardingComplete = true;
    state.data[tenantId].settings.publicSite = setup.siteSuggestions ? { enabled: false, headline: setup.siteSuggestions.headline, description: setup.siteSuggestions.description, message: setup.siteSuggestions.message, socials: [], posts: [] } : null;
    ensureStoreRoutes(state.memberships);
    return tenantId;
  }
  /** Registra somente dinheiro efetivamente recebido, inclusive pagamentos mistos. */
  function recordCash(d, payments, date, customerId, sourceId) {
    for (const p of payments)
      d.entries.unshift({
        id: id(),
        sourceId,
        customerId,
        description: "Recebimento • " + p.method,
        amount: p.amount,
        kind: "income",
        status: "paid",
        due: date.slice(0, 10),
        category: "sale",
        method: p.method,
      });
  }
  /** Confere todos os itens antes da baixa e aplica estoque, caixa e conta na mesma gravação local. */
  function completeSale(d, sale) {
    const items = sale.items || [
      {
        productId: sale.productId,
        product: sale.product,
        quantity: sale.quantity,
        total: sale.total,
      },
    ];
    const payments =
      sale.payments ||
      (sale.payment === "credit"
        ? []
        : [{ method: "cash", amount: sale.total }]);
    for (const i of items) {
      const p = d.products.find((p) => p.id === i.productId);
      if (!p || (p.stock < i.quantity && d.settings.allowNegativeStock !== true))
        throw new Error("Estoque insuficiente.");
    }
    for (const i of items) {
      const product = d.products.find((p) => p.id === i.productId);
      const stockBefore = product.stock;
      product.stock -= i.quantity;
      d.movements.unshift({
        id: id(),
        product: i.product,
        delta: -i.quantity,
        stockBefore,
        stockAfter: product.stock,
        reason: "Venda",
        saleId: sale.id,
        date: sale.date,
      });
    }
    recordCash(d, payments, sale.date, sale.customerId, sale.id);
    if (sale.customerId) {
      d.customerLedger ||= [];
      d.customerLedger.push({
        id: id(),
        customerId: sale.customerId,
        saleId: sale.id,
        date: sale.date,
        kind: "sale",
        description: "Venda " + sale.product,
        amount: -sale.total,
      });
      const amount = payments.reduce((n, p) => n + p.amount, 0);
      if (amount)
        d.customerLedger.push({
          id: id(),
          customerId: sale.customerId,
          saleId: sale.id,
          date: sale.date,
          kind: "payment",
          description: "Pagamento da venda",
          amount,
          payments,
        });
      reconcileCustomer(d, sale.customerId);
    }
  }
  const demoRepository = {
    /** Exportação integral de uma unidade, exclusiva do dono autenticado. */
    async exportBackup(tenantId) {
      const s = load(),
        access = membershipFor(s, tenantId);
      if (access?.member.role !== "owner")
        throw Error("Apenas o dono pode gerenciar backups.");
      return makeBackup(s.data[tenantId], {
        tenantId,
        name: access.name,
        revision: s.revision || 0,
      });
    },
    async assertProductAccess(tenantId, write = false, imageId = "") {
      const state = load(),
        access = membershipFor(state, tenantId);
      if (
        !write &&
        !state.data[tenantId]?.products.some((p) => p.imageId === imageId)
      )
        throw Error("Imagem não vinculada a produto desta empresa.");
      if (!access || (write && !can(access.member, "products.write")))
        throw Error("Sem permissão para a imagem do produto.");
    },
    async assertWebsiteAccess(tenantId) {
      const access = membershipFor(load(), tenantId);
      if (!can(access?.member, "website.manage"))
        throw Error("Sem permissão para gerenciar o site e os cardápios.");
    },
    async assertLogoAccess(tenantId, write = false, imageId = "") {
      const state = load();
      const access = membershipFor(state, tenantId);
      if (!access || (write && access.member.role !== "owner"))
        throw Error("Apenas o proprietário pode alterar a logo desta empresa.");
      if (!write && state.data[tenantId]?.settings.logoId !== imageId)
        throw Error("Logo não vinculada a esta empresa.");
    },
    async assertOwner(tenantId) {
      const access = membershipFor(load(), tenantId);
      if (access?.member.role !== "owner")
        throw Error("Apenas o dono pode gerenciar backups e exclusões.");
    },
    /** Observa a sessão demonstrativa sem simular credenciais reais. */
    observe(callback) {
      listeners.add(callback);
      callback(load().user);
      return () => listeners.delete(callback);
    },
    /** Obtém lojas de teste para identificar o escopo no formulário de acesso. */
    async publicTenants() {
      return load()
        .memberships.filter((t) => !t.archived)
        .map((t) => ({
          id: t.id,
          name: t.name,
          path: storePath(t),
          methods: load().data[t.id].settings.loginMethods,
        }));
    },
    async publicStore(path) {
      const state = load();
      const tenant = state.memberships.find(
        (t) => storefrontPaths(t).home === path,
      );
      return publicStoreProjection(
        tenant,
        state.data[tenant?.id]?.settings,
        state.data[tenant?.id],
      );
    },
    /** Cadastro público local: cria dono e primeira empresa, sem privilégios gerais. */
    async registerOwner({ name, email, password, companyName }) {
      const cleanName = String(name || "").trim();
      if (cleanName.length < 2 || cleanName.length > 120)
        throw new Error("Informe seu nome completo.");
      const normalizedEmail = normalizeIdentifier("email", email);
      if (!normalizedEmail) throw new Error("Informe seu e-mail.");
      if (normalizedEmail === PLATFORM_ADMIN_EMAIL)
        throw new Error(
          "Esse e-mail é reservado ao administrador. Use Primeiro acesso do administrador local.",
        );
      const credential = await createCredential(password),
        state = load();
      if (
        state.memberships.some(
          (t) => t.member.email?.toLowerCase() === normalizedEmail,
        )
      )
        throw new Error(
          "Já existe conta de proprietário com esse e-mail. Entre na sua conta.",
        );
      const owner = {
        uid: id(),
        name: cleanName,
        email: normalizedEmail,
        platformAdmin: false,
      };
      const tenantId = addEstablishment(state, owner, companyName);
      state.credentials[owner.uid] = credential;
      state.user = owner;
      save(state);
      notify(owner);
      return tenantId;
    },
    /** Lista somente empresas e filiais das quais a sessão é proprietária. */
    async ownedEstablishments() {
      const state = load();
      if (!state.user) throw new Error("Entre na sua conta.");
      return state.memberships
        .filter((t) => t.member.uid === state.user.uid)
        .map((t) => {
          const settings = state.data[t.id]?.settings || {};
          return {
            id: t.id,
            name: t.name,
            companyId: t.companyId,
            parentTenantId: t.parentTenantId,
            plan: t.plan,
            archived: !!t.archived,
            loginPath: storePath(t),
            ownerEmail: t.member.email,
            sectors: settings.sectors || [],
            enabledModules: settings.enabledModules || [],
            currency: settings.currency || "BRL",
            location: settings.location || "",
            website: settings.website || "",
            salePolicy: settings.salePolicy || "automatic",
            allowNegativeStock: settings.allowNegativeStock === true,
            allowUninvoicedPurchases: settings.allowUninvoicedPurchases !== false,
          };
        });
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
      if (!account && !tenantId && method === "email") {
        const owner = s.memberships.find(
          (t) =>
            !t.archived &&
            normalizeIdentifier("email", t.member.email) === value,
        );
        account =
          owner && accountsFor(s).find((a) => a.uid === owner.member.uid);
      }
      if (!account && tenantId) {
        const tenant = s.memberships.find((t) => t.id === tenantId),
          data = s.data[tenantId];
        if (
          !tenant ||
          tenant.archived ||
          !data?.settings.loginMethods.includes(method)
        )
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
      if (!can(access.member, "website.manage")) data.menus = [];
      data.subscription = {
        plan: planFor(
          s,
          access.member.role === "owner"
            ? access.member.uid
            : s.memberships.find((t) => t.id === tenantId).member.uid,
        ).id,
        storeAccess: {
          path: storePath(s.memberships.find((t) => t.id === tenantId)),
          accountSlug: s.memberships.find((t) => t.id === tenantId).accountSlug,
          storeSlug: s.memberships.find((t) => t.id === tenantId).storeSlug,
        },
        usage: accountUsage(
          s,
          s.memberships.find((t) => t.id === tenantId).member.uid,
        ),
      };
      if (access.member.role !== "owner") data.properties = data.properties.filter((property) => property.brokerUid === access.member.uid);
      if (access.member.role === "broker") data.customers = data.customers.filter((customer) => customer.brokerUid === access.member.uid);
      if (!can(access.member, "employees.manage")) data.employees = [];
      else
        data.employees = data.employees.map((e) => ({
          ...e,
          hasLocalPassword: !!s.credentials[e.uid],
        }));
      if (!can(access.member, "finance.manage")) data.entries = [];
      if (access.member.role !== "owner") data.usage = {};
      return data;
    },
    /** Executa comandos equivalentes ao backend para testar navegação e regras de domínio. */
    async command(tenantId, action, payload, locked = false) {
      // Navegadores compatíveis serializam escritas entre abas do mesmo ambiente local.
      if (
        !locked &&
        typeof window !== "undefined" &&
        globalThis.navigator?.locks
      ) {
        return navigator.locks.request("orbita-local-command", () =>
          demoRepository.command(tenantId, action, payload, true),
        );
      }
      let credential;
      if (action === "employee" && payload.password)
        credential = await createCredential(payload.password);
      const s = load();
      if (!s.user) throw new Error("Entre na sua conta.");
      if (action === "archiveEstablishment") {
        const target = s.memberships.find((t) => t.id === payload.id);
        if (!target || target.member.uid !== s.user.uid)
          throw Error("Apenas o proprietário pode arquivar sua empresa.");
        if (payload.confirmName !== target.name)
          throw Error("Confirme o nome exato da empresa.");
        if (
          !payload.reactivate &&
          s.memberships.filter(
            (t) => t.member.uid === s.user.uid && !t.archived,
          ).length <= 1
        )
          throw Error("Mantenha ao menos uma empresa ativa nesta conta.");
        if (
          !payload.reactivate &&
          s.memberships.some(
            (t) => t.parentTenantId === target.id && !t.archived,
          )
        )
          throw Error("Arquive as filiais primeiro.");
        if (payload.reactivate)
          assertPlanCapacity(
            planFor(s, s.user.uid),
            accountUsage(s, s.user.uid),
            "companies",
            1,
          );
        target.archived = !payload.reactivate;
        save(s);
        return true;
      }
      if (action === "setPlan") {
        if (s.user.uid !== "demo-owner")
          throw new Error("Apenas administrador da plataforma altera planos.");
        const target = s.memberships.find((t) => t.id === payload.tenantId),
          plan = Object.hasOwn(PLANS, payload.plan)
            ? PLANS[payload.plan]
            : null;
        if (!target || !plan) throw new Error("Conta ou plano inválido.");
        const usage = accountUsage(s, target.member.uid);
        assertPlanCapacity(plan, usage, "companies");
        assertPlanCapacity(plan, usage, "employees");
        s.subscriptions[target.member.uid] = {
          plan: plan.id,
          updatedAt: new Date().toISOString(),
          mode: "local-test",
        };
        for (const t of s.memberships.filter(
          (t) => t.member.uid === target.member.uid,
        ))
          t.plan = plan.id;
        save(s);
        return true;
      }
      if (action === "onboard") {
        if (!s.memberships.some((t) => t.member.uid === s.user.uid))
          throw new Error("Apenas o proprietário pode cadastrar empresas.");
        const tid = addEstablishment(s, s.user, payload.name, null, payload);
        save(s);
        return tid;
      }
      if (action === "createEstablishment") {
        const access = membershipFor(s, tenantId);
        if (access?.member.role !== "owner")
          throw new Error(
            "Apenas o proprietário pode cadastrar empresas e filiais.",
          );
        const tid = addEstablishment(
          s,
          s.user,
          payload.name,
          payload.parentTenantId || null,
          payload,
        );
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
      if (
        applyTableCommand({
          data: d,
          member,
          user: s.user,
          action,
          payload,
          id,
          recordCash,
        })
      ) {
        d.usage.commands++;
        d.usage.writes++;
        save(s);
        return true;
      }
      if (action === "restoreBackup") {
        if (member.role !== "owner")
          throw Error("Apenas o dono pode restaurar backup.");
        if (
          payload.expectedRevision !== undefined &&
          payload.expectedRevision !== (s.revision || 0)
        )
          throw Error(
            "Os dados mudaram durante a restauração. Confira e tente novamente.",
          );
        if (["firebase-manual","firebase-device"].includes(payload.backup?.source?.scope)) throw Error("O modo local não restaura os módulos especializados do Firebase.");
        const restored = validateBackup(payload.backup);
        const active = restored.employees.filter(
            (e) => e.active !== false,
          ).length,
          usage = accountUsage(s, s.user.uid),
          oldActive = new Set(
            d.employees.filter((e) => e.active !== false).map((e) => e.uid),
          ).size;
        assertPlanCapacity(
          planFor(s, s.user.uid),
          { ...usage, employees: usage.employees - oldActive + active },
          "employees",
        );
        // Novas identidades locais não herdam credenciais nem privilégios de outra conta.
        const employeeIds = new Map();
        restored.employees = restored.employees.map(
          ({ uid: _uid, password: _password, credential: _credential, hasLocalPassword: _hasLocalPassword, ...e }) => {
            const newUid = id();
            employeeIds.set(e.id,newUid);
            return { ...e, id: newUid, uid: newUid };
          },
        );
        for (const key of ["employeeLedger","properties","customers","sales","serviceVisits","appointments","tables"]) {
          for (const row of restored[key]) for (const field of ["employeeUid","employeeId","brokerUid","sellerUid"])
            if (employeeIds.has(row[field])) row[field]=employeeIds.get(row[field]);
        }
        s.data[tenantId] = { ...restored, usage: d.usage };
        s.memberships.find((t) => t.id === tenantId).name =
          restored.settings.name;
        save(s);
        return true;
      }
      if (action === "deleteItem") {
        if (member.role !== "owner")
          throw Error("Apenas o dono pode excluir ou arquivar cadastros.");
        if (
          !["products", "customers", "suppliers"].includes(payload.collection)
        )
          throw Error("Cadastro inválido.");
        const rows = d[payload.collection],
          item = rows.find((r) => r.id === payload.id);
        if (!item) throw Error("Cadastro não encontrado.");
        const linked =
          payload.collection === "products"
            ? d.sales.some(
                (s) =>
                  (s.items || []).some((i) => i.productId === item.id) ||
                  s.productId === item.id,
              ) ||
              d.movements.some((m) => m.product === item.name) ||
              d.menus.some((menu) =>
                menu.items.some((i) => i.productId === item.id),
              )
            : payload.collection === "customers"
              ? d.sales.some((s) => s.customerId === item.id) ||
                d.customerLedger.some((e) => e.customerId === item.id) ||
                d.tables.some((table) =>
                  table.payments.some((p) => p.customerId === item.id),
                )
              : false;
        if (linked || payload.archive) {
          item.archived = true;
          item.archivedAt = new Date().toISOString();
        } else d[payload.collection] = rows.filter((r) => r.id !== item.id);
      }
      if (action === "unarchiveItem") {
        if (member.role !== "owner")
          throw Error("Apenas o dono pode reativar cadastros.");
        if (
          !["products", "customers", "suppliers"].includes(payload.collection)
        )
          throw Error("Cadastro inválido.");
        const item = d[payload.collection].find((r) => r.id === payload.id);
        if (!item) throw Error("Cadastro não encontrado.");
        item.archived = false;
      }
      if (action === "importCompany") {
        need("data.import");
        need("products.write");
        need("sales.create");
        need("finance.manage");
        const preview = prepareCompanyImport(payload.input, d);
        if (preview.errors.length)
          throw new Error("Migração contém erros. Nenhum dado foi importado.");
        const date = new Date().toISOString();
        for (const row of preview.groups[0].rows) {
          const pid = id();
          d.products.push({ ...row, id: pid });
          if (row.stock)
            d.movements.push({
              id: id(),
              product: row.name,
              delta: row.stock,
              reason: "Estoque atual importado do legado",
              date,
              imported: true,
            });
        }
        for (const row of preview.groups[1].rows) {
          const { openingBalance, ...customer } = row,
            cid = id();
          d.customers.push({ ...customer, id: cid });
          if (openingBalance)
            d.customerLedger.push({
              id: id(),
              customerId: cid,
              kind: "adjustment",
              description: "Saldo atual importado do legado",
              amount: openingBalance,
              date,
            });
        }
        for (const row of preview.groups[2].rows) {
          const customer = findLegacyEntity(
            d.customers,
            preview.projectId,
            row.legacyCustomerId,
          );
          d.sales.push({
            ...row,
            id: id(),
            customerId: customer?.id || "",
            items: row.items.map((i) => ({
              ...i,
              productId:
                findLegacyEntity(
                  d.products,
                  preview.projectId,
                  i.legacyProductId,
                )?.id || "",
            })),
          });
        }
        d.sales.sort((a, b) => b.date.localeCompare(a.date));
        d.imports ||= [];
        d.imports.push({
          id: id(),
          type: "company",
          projectId: preview.projectId,
          count: preview.ready,
          skipped: preview.skipped,
          date,
          uid: s.user.uid,
        });
      }
      if (action === "importLegacy") {
        need("data.import");
        need(payload.type === "products" ? "products.write" : "sales.create");
        const preview = prepareLegacyImport(
          payload.input,
          payload.type,
          d[payload.type] || [],
        );
        if (preview.errors.length)
          throw new Error("Importação contém erros. Confira a prévia.");
        const date = new Date().toISOString();
        for (const row of preview.rows) {
          const entityId = id();
          if (payload.type === "products") {
            d.products.push({ ...row, id: entityId });
            if (row.stock)
              d.movements.unshift({
                id: id(),
                product: row.name,
                delta: row.stock,
                reason: "Saldo inicial importado",
                date,
                imported: true,
              });
          } else {
            const { openingBalance, ...customer } = row;
            d.customers.push({ ...customer, id: entityId });
            if (openingBalance) {
              d.customerLedger.push({
                id: id(),
                customerId: entityId,
                kind: "adjustment",
                description: "Saldo inicial importado do sistema antigo",
                date,
                amount: openingBalance,
              });
              reconcileCustomer(d, entityId);
            }
          }
        }
        d.imports ||= [];
        d.imports.push({
          id: id(),
          type: payload.type,
          projectId: preview.projectId,
          count: preview.rows.length,
          skipped: preview.skipped,
          date,
          uid: s.user.uid,
        });
      }
      if (action === "supplierOffer") {
        need("stock.adjust");
        const product = d.products.find(
          (p) => p.id === payload.productId && !p.archived,
        );
        if (
          !product ||
          !d.suppliers.some((s) => s.id === payload.supplierId && !s.archived)
        )
          throw Error("Produto/fornecedor inválido.");
        for (const key of ["packSize", "frequencyDays", "leadDays", "cost"])
          if (
            !Number.isSafeInteger(payload[key]) ||
            payload[key] <
              (key === "packSize" || key === "frequencyDays" ? 1 : 0) ||
            payload[key] > 1e9
          )
            throw Error("Condição do fornecedor inválida.");
        if (
          payload.expectedDate &&
          !/^\d{4}-\d{2}-\d{2}$/.test(payload.expectedDate)
        )
          throw Error("Data prevista inválida.");
        product.supplierOffers = [
          ...(product.supplierOffers || []).filter(
            (o) => o.supplierId !== payload.supplierId,
          ),
          {
            supplierId: payload.supplierId,
            packSize: payload.packSize,
            cost: payload.cost,
            leadDays: payload.leadDays,
            frequencyDays: payload.frequencyDays,
            expectedDate: payload.expectedDate || "",
          },
        ];
      }
      if (action === "stockReceipt") {
        need("stock.adjust");
        need("finance.manage");
        d.receipts ||= [];
        if (
          payload.requestId &&
          d.receipts.some((r) => r.requestId === payload.requestId)
        )
          return true;
        const receipt = prepareReceipt(d, payload);
        if (
          !receipt.noInvoice && d.receipts.some(
            (r) =>
              r.supplierId === receipt.supplierId &&
              r.number === receipt.number,
          )
        )
          throw Error("Nota desse fornecedor já registrada.");
        const rid = id(),
          date = receipt.date + "T12:00:00";
        for (const line of receipt.lines) {
          const product = d.products.find((p) => p.id === line.productId);
          if (!Number.isSafeInteger(product.stock + line.units))
            throw Error("Estoque excede limite.");
          const oldValue = product.stock * (product.cost || 0);
          product.cost = Math.round((oldValue + line.amount) / (product.stock + line.units));
          product.stock += line.units;
          d.movements.unshift({
            id: id(),
            productId: product.id,
            product: product.name,
            delta: line.units,
            reason: receipt.noInvoice ? "Compra sem nota" : "Nota " + receipt.number + " • " + receipt.supplier,
            receiptId: rid,
            date,
          });
        }
        d.receipts.unshift({
          ...receipt,
          id: rid,
          requestId: payload.requestId || "",
          createdAt: new Date().toISOString(),
        });
        d.entries.unshift({
          id: id(),
          description:
            receipt.noInvoice ? "Compra sem nota • " + receipt.lines.map((line) => line.product).join(", ") : "Compra • Nota " + receipt.number + " • " + receipt.supplier,
          kind: "expense",
          category: "variable",
          status: receipt.paid ? "paid" : "planned",
          amount: receipt.total,
          due: receipt.due,
          receiptId: rid,
        });
      }
      if (action === "generateProductImage") {
        need("products.write");
        if (
          planFor(s, s.memberships.find((t) => t.id === tenantId).member.uid)
            .id !== "premium"
        )
          throw Error("Geração de imagem por IA será exclusiva do Premium.");
        throw Error(
          "Geração de imagens ainda não habilitada: falta integrar o servidor Firebase, provedor e cotas. Nenhuma cobrança ou imagem foi gerada.",
        );
      }
      if (action === "productImage") {
        need("products.write");
        const product = d.products.find((p) => p.id === payload.id);
        if (!product || product.archived || typeof payload.imageId !== "string")
          throw Error("Produto ou imagem inválidos.");
        product.imageId = payload.imageId;
      }
      if (action === "product") {
        need("products.write");
        payload = {
          cost: d.products.find((p) => p.id === payload.id)?.cost ?? 0,
          packSize: 1,
          ...payload,
        };
        if (
          !String(payload.name || "").trim() ||
          String(payload.name).length > 120
        )
          throw Error("Nome de produto inválido.");
        for (const field of ["price", "cost"])
          if (!Number.isSafeInteger(payload[field]) || payload[field] < 0)
            throw Error("Preço/custo inválido.");
        if (
          !Number.isSafeInteger(payload.packSize) ||
          payload.packSize < 1 ||
          payload.packSize > 100000
        )
          throw Error("Embalagem inválida.");
        const minStock = stockNumber(payload.minStock ?? 0, "Estoque mínimo");
        payload = { ...payload, minStock };
        if (payload.paymentPrices !== undefined) validatePaymentPrices(payload.paymentPrices, payload.price);
        const old = d.products.find((x) => x.id === payload.id);
        const enabled = old ? productDiscountEnabled(old) : false;
        if (payload.discountEnabled !== undefined && (typeof payload.discountEnabled !== "boolean" ||
            (member.role !== "owner" && payload.discountEnabled !== enabled))) throw Error("Sem permissão para alterar descontos.");
        payload.discountEnabled = payload.discountEnabled ?? enabled;
        if (payload.openingInventory) {
          need("stock.adjust");
          if (old || !Number.isSafeInteger(payload.openingInventory.counted) || payload.openingInventory.counted < 0 || !payload.openingInventory.reason?.trim()) throw Error("Inventário inválido.");
        }
        if (old) Object.assign(old, payload, { stock: old.stock });
        else {
          const productId = payload.id || id();
          d.products.push({ ...payload, id:productId, stock:payload.openingInventory?.counted || 0 });
          if (payload.openingInventory) d.movements.unshift({ id:id(), productId, product:payload.name,
            delta:payload.openingInventory.counted, stockBefore:0, stockAfter:payload.openingInventory.counted,
            reason:payload.openingInventory.reason, kind:"opening", date:new Date().toISOString(), actorUid:member.uid });
        }
      }
      if (action === "inventoryCount") {
        need("stock.adjust");
        const product = d.products.find(p => p.id === payload.productId && !p.archived);
        if (!product || product.stock !== payload.expectedStock || !Number.isSafeInteger(payload.counted) || payload.counted < 0 || !payload.reason?.trim()) throw Error("Contagem inválida ou saldo alterado.");
        const delta = payload.counted - product.stock;
        product.stock = payload.counted;
        d.movements.unshift({ id:payload.requestId, productId:product.id, product:product.name, delta, reason:payload.reason, date:new Date().toISOString(), actorUid:member.uid });
      }
      if (action === "movement") {
        need("stock.adjust");
        const p = d.products.find((x) => x.id === payload.productId);
        if (!p || p.archived)
          throw Error("Produto não encontrado ou arquivado.");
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
        if (
          payload.requestId &&
          d.sales.some((s) => s.requestId === payload.requestId)
        )
          return true;
        const input = payload.items || [
          {
            productId: payload.productId,
            quantity: payload.quantity,
            pack: payload.pack,
          },
        ];
        if (!Array.isArray(input) || !input.length || input.length > 100)
          throw new Error("Adicione produtos à venda.");
        const merged = new Map();
        for (const line of input) {
          const p = d.products.find((p) => p.id === line.productId);
          if (!p || p.archived)
            throw new Error("Produto não encontrado ou arquivado.");
          const q = baseQuantity(
            line.quantity,
            line.pack === "package" ? p.packSize : 1,
          );
          const old = merged.get(p.id);
          merged.set(p.id, {
            productId: p.id,
            product: p.name,
            quantity: q + (old?.quantity || 0),
            unitPrice: productUnitPrice(p, payload.priceMethod || ""),
          });
        }
        const items = [...merged.values()].map((i) => ({
          ...i,
          total: i.quantity * i.unitPrice,
        }));
        const total = items.reduce((n, i) => n + i.total, 0);
        if (!Number.isSafeInteger(total) || total <= 0 || total > 1e11)
          throw new Error("Total da venda inválido.");
        const inputPayments = payload.payments ??
          (payload.payment === "credit" ? [] : [{ method:payload.payment || "cash", amount:total }]);
        const choices = paymentChoices(d.products, d.settings).map(row => row.id);
        if (!Array.isArray(inputPayments) || inputPayments.length > 30 ||
            inputPayments.some(row => !choices.includes(row.method) || !Number.isSafeInteger(row.amount) || row.amount <= 0 || row.amount > 1e11))
          throw Error("Pagamentos inválidos.");
        const payments = inputPayments.map(({ method, amount, label, recordedAt }) => ({ method, amount, recordedAt:draftTime(recordedAt, new Date().toISOString()), ...(label ? { label } : {}) }));
        const paid = payments.reduce((n, p) => n + p.amount, 0);
        const customerId = payload.customerId || "";
        if (
          customerId &&
          !d.customers.some((c) => c.id === customerId && !c.archived)
        )
          throw new Error("Cliente não encontrado.");
        if (member.role === "seller" && customerId && !d.customers.some(c => c.id === customerId && !c.archived && c.allowSellerSelection === true))
          throw Error("Este cliente não foi liberado para vendedores.");
        if (!anonymousCardAllowed(d.settings, customerId, payments))
          throw Error("Selecione um cliente para pagar em débito ou crédito. A empresa não liberou vendas sem identificação nesses cartões.");
        if (!customerId && paid !== total)
          throw new Error(
            "Selecione um cliente para saldo pendente ou crédito.",
          );
        for (const i of items)
          if (
            d.products.find((p) => p.id === i.productId).stock < i.quantity &&
            d.settings.allowNegativeStock !== true
          )
            throw new Error("Estoque insuficiente.");
        const pending =
          d.settings.salePolicy === "approval" && !can(member, "sales.approve");
        const sale = {
          id: id(),
          requestId: payload.requestId || id(),
          items,
          payments,
          total,
          customerId,
          product: items.map((i) => i.product).join(", "),
          quantity: items.reduce((n, i) => n + i.quantity, 0),
          status: pending ? "pending" : "completed",
          actorUid:member.uid, version:1,
          date: new Date().toISOString(),
          outstanding: 0,
        };
        d.sales.unshift(sale);
        if (!pending) completeSale(d, sale);
      }
      if (action === "saleCancel") {
        const sale = d.sales.find(row => row.id === payload.saleId);
        if (!sale || !canEditSale(member, d.settings, sale, member.uid)) throw Error("Sem permissão para cancelar esta venda.");
        if (sale.status === "cancelled") return true;
        if (sale.historical || sale.tableId || sale.additions?.length || !["completed","pending"].includes(sale.status))
          throw Error("Esta venda exige revisão do administrador e do financeiro antes do cancelamento.");
        if ((sale.version || 1) !== payload.version) throw Error("A venda foi alterada. Atualize a tela.");
        const reason = String(payload.reason || "").trim();
        if (reason.length < 3 || reason.length > 300) throw Error("Informe o motivo do cancelamento.");
        const completed = sale.status === "completed";
        const payments = cancellationPayments(sale);
        const paid = payments.reduce((n,p) => n + p.amount, 0);
        if (paid && payload.refundConfirmed !== true) throw Error("Confirme a devolução dos valores recebidos.");
        if (completed && (!sale.items?.length || sale.items.some(i => !i.productId && !i.serviceId)))
          throw Error("Itens antigos exigem conferência manual do estoque.");
        if (completed && d.customerLedger.some(e => e.saleId === sale.id && e.allocationSaleId))
          throw Error("Esta venda tem recebimentos posteriores. Revise-os no financeiro antes de cancelar.");
        const quantities = new Map();
        if (completed) for (const item of sale.items) if (item.productId)
          quantities.set(item.productId, (quantities.get(item.productId) || 0) + item.quantity);
        for (const productId of quantities.keys()) if (!d.products.some(p => p.id === productId)) throw Error("Produto não encontrado.");
        const date = new Date().toISOString();
        for (const [productId, quantity] of quantities) {
          const product = d.products.find(p => p.id === productId), stockBefore = product.stock;
          product.stock += quantity;
          d.movements.unshift({ id:id(), productId, product:product.name, delta:quantity, stockBefore, stockAfter:product.stock,
            reason:"Cancelamento de venda: " + reason, saleId:sale.id, date, actorUid:member.uid });
        }
        payments.forEach((payment, i) => d.entries.push({ id:sale.id + "-refund-" + i, saleId:sale.id,
          customerId:sale.customerId || "", description:"Devolução registrada • " + payment.method, amount:payment.amount,
          kind:"expense", status:"paid", category:"saleCancellation", method:payment.method, due:date.slice(0,10) }));
        if (completed && sale.customerId) {
          d.customerLedger.push({ id:id(), customerId:sale.customerId, saleId:sale.id, date, kind:"saleAdjustment",
            description:"Cancelamento de venda: " + reason, amount:sale.total });
          if (paid) d.customerLedger.push({ id:id(), customerId:sale.customerId, saleId:sale.id, date, kind:"paymentReversal",
            description:"Devolução da venda: " + reason, amount:-paid });
        }
        Object.assign(sale, { status:"cancelled", outstanding:0, cancelledAt:date, cancelledBy:member.uid,
          cancelReason:reason, refundRecorded:paid, version:(sale.version || 1) + 1 });
        if (sale.customerId) reconcileCustomer(d, sale.customerId);
        d.audit ||= [];
        d.audit.push({ id:crypto.randomUUID(), action:"saleCancel", actorUid:member.uid, date, detail:{ saleId:sale.id, reason } });
      }
      if (action === "approve") {
        need("sales.approve");
        const sale = d.sales.find((s) => s.id === payload.id);
        if (!sale || sale.status !== "pending")
          throw new Error("Venda já processada.");
        completeSale(d, sale);
        sale.status = "completed";
        if (sale.customerId) reconcileCustomer(d, sale.customerId);
      }
      if (action === "appendSale") {
        if (d.sales.find((s) => s.id === payload.saleId)?.tableId)
          throw Error(
            "Mesa encerrada não aceita novos itens. Abra outra mesa.",
          );
        need("sales.create");
        const sale = d.sales.find((x) => x.id === payload.saleId);
        if (!sale || sale.status !== "completed" || sale.historical)
          throw new Error("Selecione uma venda concluída.");
        if (d.settings.salePolicy === "approval") need("sales.approve");
        if (!payload.requestId) throw new Error("Identificador obrigatório.");
        sale.additions ||= [];
        if (sale.additions.some((a) => a.requestId === payload.requestId))
          return true;
        if (!sale.customerId)
          throw new Error("Novos produtos a prazo exigem cliente vinculado.");
        const p = d.products.find((p) => p.id === payload.productId);
        if (!p || p.archived)
          throw new Error("Produto não encontrado ou arquivado.");
        const quantity = baseQuantity(
            payload.quantity,
            payload.pack === "package" ? p.packSize : 1,
          ),
          total = quantity * p.price;
        if (
          !Number.isSafeInteger(total) ||
          total <= 0 ||
          sale.total + total > 1e11
        )
          throw new Error("Total inválido.");
        if (p.stock < quantity) throw new Error("Estoque insuficiente.");
        const date = new Date().toISOString(),
          item = {
            productId: p.id,
            product: p.name,
            quantity,
            unitPrice: p.price,
            total,
          };
        sale.items.push(item);
        sale.quantity += quantity;
        sale.total += total;
        sale.product = [...new Set(sale.items.map((i) => i.product))].join(
          ", ",
        );
        sale.additions.push({ requestId: payload.requestId, date, item });
        p.stock -= quantity;
        d.movements.unshift({
          id: id(),
          product: p.name,
          delta: -quantity,
          reason: "Complemento de venda",
          date,
        });
        d.customerLedger.push({
          id: id(),
          customerId: sale.customerId,
          saleId: sale.id,
          date,
          kind: "sale",
          description: "Complemento da venda • " + p.name,
          amount: -total,
        });
        reconcileCustomer(d, sale.customerId);
      }
      if (action === "customerPayment" || action === "customerAdjustment") {
        need("finance.manage");
        const customer = d.customers.find((c) => c.id === payload.customerId);
        if (!customer) throw new Error("Cliente não encontrado.");
        if (!payload.requestId)
          throw new Error("Identificador da operação obrigatório.");
        if (d.customerLedger.some((e) => e.requestId === payload.requestId))
          return true;
        const linkedSale = payload.saleId
          ? d.sales.find(
              (x) =>
                x.id === payload.saleId &&
                (x.customerId === customer.id ||
                  x.allocations?.some((a) => a.customerId === customer.id)) &&
                x.status === "completed",
            )
          : null;
        if (payload.saleId && !linkedSale)
          throw new Error("Venda não encontrada para este cliente.");
        if (linkedSale?.historical)
          throw new Error(
            "Registre recebimentos históricos pela conta do cliente.",
          );
        const date = new Date().toISOString();
        if (action === "customerPayment") {
          const payments = validPayments(payload.payments);
          if (!payments.length) throw new Error("Informe o recebimento.");
          const amount = payments.reduce((n, p) => n + p.amount, 0),
            eventId = id();
          d.customerLedger.push({
            id: eventId,
            requestId: payload.requestId,
            customerId: customer.id,
            date,
            kind: "payment",
            description: linkedSale
              ? "Recebimento da compra • " + linkedSale.product
              : "Recebimento do cliente",
            saleId: linkedSale?.id || "",
            allocationSaleId: linkedSale?.id || "",
            amount,
            payments,
          });
          recordCash(d, payments, date, customer.id, eventId);
        } else {
          if (
            !Number.isSafeInteger(payload.amount) ||
            payload.amount === 0 ||
            Math.abs(payload.amount) > 1e11 ||
            !String(payload.description || "").trim()
          )
            throw new Error("Informe valor e justificativa do ajuste.");
          d.customerLedger.push({
            id: id(),
            requestId: payload.requestId,
            customerId: customer.id,
            date,
            kind: "adjustment",
            description: payload.description.trim(),
            amount: payload.amount,
          });
        }
        reconcileCustomer(d, customer.id);
      }
      if (action === "employee") {
        need("employees.manage");
        const identifiers = employeeIdentifiers(
          payload,
          d.settings.loginMethods,
        );
        if (identifiers.email === PLATFORM_ADMIN_EMAIL)
          throw new Error("O e-mail do administrador geral é reservado.");
        const existing = payload.uid
          ? d.employees.find((e) => e.uid === payload.uid)
          : null;
        if (payload.uid && !existing)
          throw new Error("Funcionário não encontrado.");
        const employeeId = existing?.uid || id();
        const ownerUid = s.memberships.find((t) => t.id === tenantId).member
          .uid;
        const alreadyActive = s.memberships
          .filter((t) => t.member.uid === ownerUid)
          .some((t) =>
            s.data[t.id].employees.some(
              (e) => e.uid === employeeId && e.active !== false,
            ),
          );
        if (payload.active === true && !alreadyActive)
          assertPlanCapacity(
            planFor(s, ownerUid),
            accountUsage(s, ownerUid),
            "employees",
            1,
          );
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
        if ((!existing || !s.credentials[employeeId]) && !credential)
          throw new Error("Defina uma senha inicial para o funcionário.");
        if (
          !["seller", "manager", ...(d.settings.sectors?.some((sector) => ["real_estate", "real_estate_agent", "construction_company"].includes(sector)) && d.settings.enabledModules?.includes("property_management") ? ["broker"] : [])].includes(payload.role) ||
          !Array.isArray(payload.permissions) ||
          payload.permissions.some((p) => !rolePermissions("owner").includes(p))
        )
          throw new Error("Perfil ou permissões inválidos.");
        if (payload.role === "broker" && !payload.permissions.includes("properties.manage")) throw new Error("O perfil de corretor precisa ter acesso ao módulo de imóveis.");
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

      if (action === "propertyNews") {
        need("properties.manage");
        if (!d.settings.sectors?.some((sector) => ["real_estate", "real_estate_agent", "construction_company"].includes(sector)) || !d.settings.enabledModules?.includes("property_management"))
          throw new Error("O módulo imobiliário não está habilitado neste estabelecimento.");
        d.settings.publicSite = validateStorefront({ ...(d.settings.publicSite || {}), news: Array.isArray(payload.news) ? payload.news : [] });
      }
      if (action === "property") {
        need("properties.manage");
        if (!d.settings.sectors?.some((sector) => ["real_estate", "real_estate_agent", "construction_company"].includes(sector)) || !d.settings.enabledModules?.includes("property_management"))
          throw new Error("O módulo imobiliário não está habilitado neste estabelecimento.");
        const current = payload.id ? d.properties.find((item) => item.id === payload.id) : null;
        if (payload.id && !current && payload.createIfMissing !== true) throw new Error("Imóvel não encontrado.");
        if (current && member.role !== "owner" && current.brokerUid !== member.uid)
          throw new Error("Você só pode alterar os imóveis atribuídos a você.");
        if (typeof payload.archived === "boolean") {
          current.archived = payload.archived;
          current.updatedAt = new Date().toISOString();
        } else {
          const brokerUid = member.role === "owner" ? (payload.brokerUid || member.uid) : member.uid;
          if (member.role === "owner" && brokerUid !== member.uid) {
            const broker = d.employees.find((employee) => employee.uid === brokerUid && employee.active && employee.role === "broker");
            if (!broker) throw new Error("Selecione um corretor ativo cadastrado nesta imobiliária.");
          }
          const property = {
            id: current?.id || payload.id || id(),
            title: String(payload.title || "").trim(),
            code: String(payload.code || "").trim(),
            propertyType: payload.propertyType,
            purpose: payload.purpose,
            status: payload.status,
            salePrice: Number(payload.salePrice || 0),
            rentPrice: Number(payload.rentPrice || 0),
            condominium: Number(payload.condominium || 0),
            propertyTax: Number(payload.propertyTax || 0),
            area: Number(payload.area || 0),
            bedrooms: Number(payload.bedrooms || 0),
            bathrooms: Number(payload.bathrooms || 0),
            parkingSpaces: Number(payload.parkingSpaces || 0),
            street: String(payload.street || "").trim(),
            number: String(payload.number || "").trim(),
            neighborhood: String(payload.neighborhood || "").trim(),
            city: String(payload.city || "").trim(),
            state: String(payload.state || "").trim().toUpperCase(),
            postalCode: String(payload.postalCode || "").trim(),
            latitude: payload.latitude == null || payload.latitude === "" ? null : Number(payload.latitude),
            longitude: payload.longitude == null || payload.longitude === "" ? null : Number(payload.longitude),
            description: String(payload.description || "").trim(),
            ownerName: String(payload.ownerName || "").trim(),
            ownerPhone: String(payload.ownerPhone || "").trim(),
            ownerEmail: String(payload.ownerEmail || "").trim(),
            marketValue: Number(payload.marketValue || 0),
            ownerAskingPrice: Number(payload.ownerAskingPrice || 0),
            evaluationNotes: String(payload.evaluationNotes || "").trim(),
            pricingStudy: payload.pricingStudy || null,
            acquisitionStage: payload.acquisitionStage || "new",
            exclusivityUntil: String(payload.exclusivityUntil || ""),
            attachments: current?.attachments || [],
            scene: current?.scene || null,
            tour: current?.tour || { spaces: [] },
            published: payload.published === true && payload.isDraft !== true,
            isDraft: payload.isDraft === true,
            brokerUid,
            archived: false,
            createdAt: current?.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          if ((payload.isDraft !== true && (!property.title || property.title.length > 120 || !property.city)) || !["house", "apartment", "land", "lot", "commercial", "rural", "other"].includes(property.propertyType) || !["sale", "rent", "both"].includes(property.purpose) || !["available", "reserved", "negotiating", "sold", "rented"].includes(property.status) || ![property.salePrice, property.rentPrice, property.condominium, property.propertyTax, property.area, property.bedrooms, property.bathrooms, property.parkingSpaces].every((value) => Number.isFinite(value) && value >= 0))
            throw new Error("Confira os dados do imóvel antes de salvar.");
          if (property.published && !["authorized", "published"].includes(property.acquisitionStage)) throw new Error("A captação precisa estar autorizada antes da publicação.");
          if (property.purpose === "sale" && property.status === "rented") throw new Error("Um imóvel somente para venda não pode estar marcado como alugado.");
          if (property.purpose === "rent" && property.status === "sold") throw new Error("Um imóvel somente para locação não pode estar marcado como vendido.");
          if (current) d.properties[d.properties.indexOf(current)] = property;
          else d.properties.unshift(property);
        }
      }
      if (action === "propertyAttachment") {
        need("properties.manage");
        const property = d.properties.find((item) => item.id === payload.propertyId);
        if (!property) throw new Error("Imóvel não encontrado.");
        if (member.role !== "owner" && property.brokerUid !== member.uid) throw new Error("Você só pode alterar imóveis atribuídos a você.");
        property.attachments ||= [];
        if (payload.removeId) property.attachments = property.attachments.filter((file) => file.id !== payload.removeId);
        else {
          const file = payload.attachment || {};
          if (!file.id || !file.name || !Number.isSafeInteger(file.size) || file.size < 1 || file.size > (String(file.type).startsWith("video/") ? 200 * 1024 * 1024 : 20 * 1024 * 1024) || !["image/png", "image/jpeg", "image/webp", "application/pdf", "text/plain", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "video/mp4", "video/webm", "video/quicktime"].includes(file.type)) throw new Error("Anexo inválido.");
          if (property.attachments.length >= 30) throw new Error("Este imóvel atingiu o limite de 30 anexos.");
          property.attachments.push({ id: file.id, name: file.name, size: file.size, type: file.type, date: new Date().toISOString() });
        }
        property.updatedAt = new Date().toISOString();
      }
      if (action === "propertyScene") {
        need("properties.manage");
        const property = d.properties.find((item) => item.id === payload.propertyId);
        if (!property) throw new Error("Imóvel não encontrado.");
        if (member.role !== "owner" && property.brokerUid !== member.uid) throw new Error("Você só pode alterar imóveis atribuídos a você.");
        if (payload.scene == null) property.scene = null;
        else {
          const scene = payload.scene || {};
          if (!property.published || property.archived || property.status !== "available") throw new Error("Publique o imóvel e o site antes de adicionar o modelo 3D.");
          if (!scene.id || !scene.name?.toLowerCase().endsWith(".glb") || scene.type !== "model/gltf-binary" || !Number.isSafeInteger(scene.size) || scene.size < 1 || scene.size > 200 * 1024 * 1024) throw new Error("Modelo 3D inválido.");
          property.scene = { id: scene.id, name: scene.name, size: scene.size, type: scene.type, date: new Date().toISOString() };
        }
        property.updatedAt = new Date().toISOString();
      }
      if (action === "propertyTour") {
        need("properties.manage");
        const property = d.properties.find((item) => item.id === payload.propertyId);
        if (!property) throw new Error("Imóvel não encontrado.");
        if (member.role !== "owner" && property.brokerUid !== member.uid) throw new Error("Você só pode alterar imóveis atribuídos a você.");
        const spaces = Array.isArray(property.tour?.spaces) ? [...property.tour.spaces] : [];
        if (payload.removeId) property.tour = { spaces: spaces.filter(item => item.id !== payload.removeId) };
        else {
          if (!property.published || property.archived || property.status !== "available") throw new Error("Publique o imóvel e o site antes de adicionar pontos à visita virtual.");
          const space = payload.space || {};
          if (!["entrance", "living", "kitchen", "bedroom", "bathroom", "exterior", "balcony"].includes(space.type) || !space.id ||
            !/^[a-f0-9-]{36}$/i.test(space.mediaId || "") || !Number.isInteger(space.index) || space.index < 0 || space.index > 20 ||
            !Number.isInteger(space.width) || !Number.isInteger(space.height) || Math.abs(space.width / space.height - 2) > 0.01 ||
            !Number.isSafeInteger(space.size) || space.size < 1 || space.size > 20 * 1024 * 1024) throw new Error("Panorama inválido.");
          property.tour = { spaces: [...spaces.filter(item => item.id !== space.id), { id: space.id, type: space.type, index: space.index, mediaId: space.mediaId, width: space.width, height: space.height, size: space.size, contentType: "image/jpeg", capturedAt: new Date().toISOString() }] };
        }
        property.updatedAt = new Date().toISOString();
      }
      if (action === "financeSupplier") {
        need("finance.manage");
        const name = String(payload.name || "").trim();
        if (name.length < 2 || name.length > 120)
          throw new Error("Informe um fornecedor com nome de 2 a 120 caracteres.");
        if (d.suppliers.some((supplier) => !supplier.archived && supplier.name.trim().toLowerCase() === name.toLowerCase()))
          throw new Error("Este fornecedor já está cadastrado.");
        d.suppliers.push({ id: id(), name, email: String(payload.email || "").trim(), phone: String(payload.phone || "").trim() });
      }
      if (action === "entry") {
        need("finance.manage");
        const supplier = payload.supplierId ? d.suppliers.find((item) => item.id === payload.supplierId && !item.archived) : null;
        if (payload.supplierId && !supplier) throw new Error("Fornecedor não encontrado ou arquivado.");
        d.entries.unshift({ ...payload, ...(supplier ? { supplierId: supplier.id, supplierName: supplier.name } : {}), id: id() });
      }
      if (action === "settle") {
        need("finance.manage");
        const entry = d.entries.find((e) => e.id === payload.id);
        if (!entry || entry.status !== "planned")
          throw new Error("Lançamento já processado.");
        if (entry.category === "receivable")
          throw new Error(
            "Registre o recebimento no extrato do cliente, informando a forma de pagamento.",
          );
        entry.status = "paid";
      }
      if (action === "menuSave") {
        need("website.manage");
        const current = d.menus.find((m) => m.id === payload.id);
        if ((current?.version || 0) !== payload.expectedVersion)
          throw Error(
            "Este cardápio foi alterado em outra sessão. Atualize a página antes de salvar.",
          );
        const menu = validateMenu(payload, d.products);
        if (!menu.id) menu.id = id();
        menu.version = (current?.version || 0) + 1;
        menu.updatedAt = new Date().toISOString();
        if (current) d.menus[d.menus.indexOf(current)] = menu;
        else d.menus.push(menu);
      }
      if (action === "menuDelete") {
        need("website.manage");
        const current = d.menus.find((m) => m.id === payload.id);
        if (!current || current.name !== payload.confirmName)
          throw Error("Confirme o nome do cardápio.");
        if (current.version !== payload.expectedVersion)
          throw Error("Cardápio desatualizado. Atualize antes de excluir.");
        d.menus = d.menus.filter((m) => m.id !== payload.id);
      }
      if (action === "websiteSettings") {
        need("website.manage");
        d.settings.publicSite = validateStorefront(payload);
      }
      if (action === "stockPolicy") {
        if (member.role !== "owner") throw new Error("Apenas o proprietário.");
        if (!d.settings.enabledModules?.includes("stock")) throw new Error("Estoque desabilitado.");
        if (typeof payload.allowNegativeStock !== "boolean") throw new Error("Configuração de estoque inválida.");
        d.settings.allowNegativeStock = payload.allowNegativeStock;
      }
      if (action === "companyLogo") {
        if (member.role !== "owner") throw Error("Apenas o proprietário pode alterar a logo.");
        if (typeof payload?.logoId !== "string" ||
          (payload.logoId && !/^[a-f0-9-]{36}$/i.test(payload.logoId)))
          throw Error("Identificador de logo inválido.");
        d.settings.logoId = payload.logoId;
      }
      if (action === "settings") {
        if (payload.stockEntryReasons !== undefined) payload.stockEntryReasons = validateStockEntryReasons(payload.stockEntryReasons);
        if (member.role !== "owner") throw new Error("Apenas proprietário.");
        if (payload.salePageSize !== undefined && (!Number.isSafeInteger(payload.salePageSize) || payload.salePageSize < 1 || payload.salePageSize > 100))
          throw Error("Quantidade por página inválida.");
        if (
          payload.logoId != null &&
          (typeof payload.logoId !== "string" ||
            (payload.logoId && !/^[a-f0-9-]{36}$/i.test(payload.logoId)))
        )
          throw Error("Identificador de logo inválido.");
        if (payload.accentColor && !/^#[0-9a-f]{6}$/i.test(payload.accentColor))
          throw Error("Cor de destaque inválida.");
        if (payload.fontFamily && !STORE_FONTS[payload.fontFamily])
          throw Error("Fonte inválida.");
        if (payload.publicSite)
          payload = {
            ...payload,
            publicSite: validateStorefront(payload.publicSite),
          };
        if (
          payload.allowNegativeStock !== undefined &&
          typeof payload.allowNegativeStock !== "boolean"
        )
          throw Error("Configuração de estoque inválida.");
        if (payload.allowAnonymousCardPayments !== undefined && typeof payload.allowAnonymousCardPayments !== "boolean")
          throw Error("Configuração de cartões sem identificação inválida.");
        if (payload.allowUninvoicedPurchases !== undefined && typeof payload.allowUninvoicedPurchases !== "boolean")
          throw Error("Configuração de compras sem nota inválida.");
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
        if (
          payload.backgroundColor &&
          !/^#[0-9a-f]{6}$/i.test(payload.backgroundColor)
        )
          throw Error("Cor inválida.");
        const tenant = s.memberships.find((t) => t.id === tenantId);
        if (payload.accountSlug || payload.storeSlug) {
          const accountSlug = slug(payload.accountSlug || tenant.accountSlug),
            storeSlug = slug(payload.storeSlug || tenant.storeSlug);
          if (
            s.memberships.some(
              (t) =>
                t.member.uid !== s.user.uid && t.accountSlug === accountSlug,
            )
          )
            throw Error("Endereço da conta já utilizado.");
          if (
            s.memberships.some(
              (t) =>
                t.id !== tenantId &&
                t.member.uid === s.user.uid &&
                t.storeSlug === storeSlug,
            )
          )
            throw Error("Endereço da loja já utilizado.");
          for (const t of s.memberships.filter(
            (t) => t.member.uid === s.user.uid,
          ))
            t.accountSlug = accountSlug;
          tenant.storeSlug = storeSlug;
        }
        const { accountSlug: _accountSlug, storeSlug: _storeSlug, clearBackground, modules, ...settingsPayload } =
          payload;
        if (settingsPayload.appearanceThemes !== undefined) {
          settingsPayload.appearanceThemes = validateCompanyThemes(settingsPayload.appearanceThemes,
            settingsPayload.appearanceThemeId, settingsPayload.appearanceDefaultMode);
          const colors = settingsPayload.appearanceThemes[settingsPayload.appearanceThemeId][settingsPayload.appearanceDefaultMode];
          settingsPayload.backgroundColor = colors.background;
          settingsPayload.accentColor = colors.accent;
        }
        if (clearBackground) {
          settingsPayload.backgroundColor = ""; settingsPayload.accentColor = "";
          delete d.settings.appearanceThemes; delete d.settings.appearanceThemeId; delete d.settings.appearanceDefaultMode;
        }
        if (modules) {
          settingsPayload.enabledModules = modules;
          if (!modules.includes("stock")) settingsPayload.allowNegativeStock = false;
        }
        d.settings = { ...d.settings, ...settingsPayload };
        s.memberships.find((x) => x.id === tenantId).name = d.settings.name;
      }
      if (action === "productIcons") {
        need("products.write");
        if (member.role !== "owner") throw new Error("Apenas o administrador da empresa pode gerenciar ícones.");
        const allowedGlyphs = ["drink", "candy", "cigarette", "package", "cart", "wine"];
        if (!Array.isArray(payload.icons) || payload.icons.length > 30) throw new Error("Lista de ícones inválida.");
        const icons = payload.icons.map((item) => {
          if (!/^custom-[a-z0-9-]{1,40}$/.test(item?.id || "") || !item.label || item.label.length > 40 || !allowedGlyphs.includes(item.glyph))
            throw new Error("Ícone inválido.");
          return { id: item.id, label: item.label.trim(), glyph: item.glyph };
        });
        if (new Set(icons.map((item) => item.id)).size !== icons.length) throw new Error("Existem ícones repetidos.");
        d.settings.productIcons = icons;
      }
      if (action === "customer" || action === "supplier") {
        need("sales.create");
        d[action === "customer" ? "customers" : "suppliers"].push({
          ...payload,
          ...(action === "customer" ? { brokerUid: member.uid, stage: "new", interactions: [], allowSellerSelection:false } : {}),
          id: id(),
        });
      }
      if (action === "customerSaleAccess") {
        if (member.role === "seller") throw Error("Sem permissão.");
        need("customers.manage");
        const customer = d.customers.find(item => item.id === payload.customerId);
        if (!customer || typeof payload.allowed !== "boolean") throw Error("Liberação inválida.");
        customer.allowSellerSelection = payload.allowed;
      }
      if (action === "customerStage" || action === "customerInteraction") {
        need("customers.manage");
        const customer = d.customers.find((item) => item.id === payload.customerId);
        if (!customer) throw new Error("Cliente não encontrado.");
        if (member.role === "broker" && customer.brokerUid !== member.uid)
          throw new Error("Este cliente não pertence à sua carteira.");
        if (action === "customerStage") {
          if (!["new", "contacted", "qualified", "visit_scheduled", "proposal", "converted", "inactive"].includes(payload.stage))
            throw new Error("Etapa inválida.");
          customer.stage = payload.stage;
        } else {
          customer.interactions ||= [];
          if (customer.interactions.length >= 100) throw new Error("Este histórico atingiu o limite de 100 registros.");
          if (!Array.isArray(payload.attachments) || payload.attachments.length > 10)
            throw new Error("Anexos inválidos.");
          if (!String(payload.text || "").trim() && !payload.attachments.length)
            throw new Error("Escreva uma observação ou anexe um arquivo.");
          customer.interactions.push({
            id: payload.interactionId || id(),
            channel: payload.channel,
            text: String(payload.text || "").trim().slice(0, 3000),
            attachments: payload.attachments,
            actorUid: member.uid,
            actorName: member.name || "Corretora",
            date: new Date().toISOString(),
          });
          if (payload.channel === "whatsapp" && customer.stage === "new") customer.stage = "contacted";
        }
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
        accountUsage: accountUsage(s, t.member.uid),
        ...s.data[t.id].usage,
        employees: s.data[t.id].employees.length,
      }));
    },
    /** Valida capacidade antes de acessar arquivos; local não substitui regras de produção. */
    async assertFileAccess(tenantId) {
      const access = membershipFor(load(), tenantId);
      if (!can(access?.member, "files.manage") && !can(access?.member, "customers.manage") && !can(access?.member, "properties.manage"))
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
          reject(
            new Error("Feche outras abas para limpar os arquivos locais."),
          );
      });
      localStorage.removeItem(KEY);
      location.reload();
    },
  };

  return demoRepository;
}
export const demoRepository = createDemoRepository({
  getItem: (key) => globalThis.localStorage.getItem(key),
  setItem: (key, value) => globalThis.localStorage.setItem(key, value),
  removeItem: (key) => globalThis.localStorage.removeItem(key),
});


