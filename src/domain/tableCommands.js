import { can, baseQuantity } from "./policy.js";
import { validPayments, reconcileCustomer } from "./customerAccount.js";
const fail = (message) => {
  throw Error(message);
};
/** Comandas compartilhadas pela loja: itens servidos baixam estoque; dinheiro só entra ao receber. */
export function applyTableCommand({
  data: d,
  member,
  user,
  action,
  payload,
  id,
  recordCash,
}) {
  if (
    ![
      "tableSettings",
      "tableOpen",
      "tableAdd",
      "tablePay",
      "tableClose",
      "tableCancel",
    ].includes(action)
  )
    return false;
  d.tables ||= [];
  if (action === "tableSettings") {
    if (!can(member, "tables.configure"))
      fail("Sem permissão para configurar mesas.");
    d.settings.tablesEnabled = payload.enabled === true;
    return true;
  }
  if (!can(member, "sales.create")) fail("Sem permissão para operar mesas.");
  if (
    typeof payload.requestId !== "string" ||
    !payload.requestId ||
    payload.requestId.length > 100
  )
    fail("Identificador da operação inválido.");
  const date = new Date().toISOString();
  if (action === "tableOpen") {
    if (d.tables.some((t) => t.requestId === payload.requestId)) return true;
    if (!d.settings.tablesEnabled) fail("Mesas desabilitadas nesta loja.");
    const nickname = String(payload.nickname || "").trim();
    if (nickname.length < 2 || nickname.length > 80)
      fail("Informe um apelido de 2 a 80 caracteres.");
    if (d.tables.filter((t) => t.status === "open").length >= 100)
      fail("Limite de 100 mesas abertas.");
    if (
      d.tables.some(
        (t) =>
          t.status === "open" &&
          t.nickname.toLowerCase() === nickname.toLowerCase(),
      )
    )
      fail("Já existe mesa aberta com esse apelido.");
    d.tables.unshift({
      id: id(),
      requestId: payload.requestId,
      nickname,
      status: "open",
      date,
      createdBy: user.uid,
      items: [],
      payments: [],
      events: [],
      total: 0,
      version: 0,
    });
    return true;
  }
  const table = d.tables.find((t) => t.id === payload.tableId);
  if (!table) fail("Mesa não encontrada nesta empresa.");
  const replay = table.events.find((e) => e.requestId === payload.requestId);
  if (replay) {
    if (replay.action !== action)
      fail("Identificador já usado em outra operação.");
    return true;
  }
  if (table.status !== "open") fail("Mesa já encerrada.");
  if (payload.version !== table.version)
    fail("Mesa alterada por outro lançamento. Atualize e confira novamente.");
  if (action === "tableAdd") {
    if (table.items.length >= 1000) fail("Limite de itens da mesa atingido.");
    if (!["unit", "package"].includes(payload.pack))
      fail("Forma de movimentação inválida.");
    const product = d.products.find(
      (p) => p.id === payload.productId && !p.archived,
    );
    if (!product) fail("Produto não encontrado.");
    const quantity = baseQuantity(
        payload.quantity,
        payload.pack === "package" ? product.packSize : 1,
      ),
      total = quantity * product.price;
    if (
      !Number.isSafeInteger(total) ||
      total <= 0 ||
      table.total + total > 1e11 ||
      product.stock < quantity
    )
      fail("Preço, quantidade ou estoque insuficiente.");
    product.stock -= quantity;
    table.items.push({
      id: id(),
      productId: product.id,
      product: product.name,
      quantity,
      unitPrice: product.price,
      total,
      date,
      uid: user.uid,
    });
    table.total += total;
    d.movements.unshift({
      id: id(),
      productId: product.id,
      product: product.name,
      delta: -quantity,
      reason: "Mesa • " + table.nickname,
      tableId: table.id,
      date,
    });
  }
  if (action === "tablePay") {
    if (table.payments.length >= 1000)
      fail("Limite de pagamentos da mesa atingido.");
    const payments = validPayments(payload.payments);
    if (payments.length !== 1) fail("Registre um pagamento por vez.");
    const paid = table.payments.reduce((n, p) => n + p.amount, 0),
      payerName = String(payload.payerName || "").trim();
    if (!payerName || payerName.length > 120) fail("Identifique quem pagou.");
    if (paid + payments[0].amount > table.total)
      fail(
        "Pagamento excede o restante da mesa. Informe o valor líquido, sem troco.",
      );
    const customerId = payload.customerId || "";
    if (
      customerId &&
      !d.customers.some((c) => c.id === customerId && !c.archived)
    )
      fail("Cliente do pagamento inválido.");
    const payment = {
      ...payments[0],
      id: id(),
      payerName,
      customerId,
      date,
      uid: user.uid,
    };
    table.payments.push(payment);
    recordCash(d, payments, date, customerId, payment.id);
  }
  if (action === "tableCancel") {
    if (table.items.length || table.payments.length)
      fail("Somente mesa vazia pode ser cancelada.");
    table.status = "cancelled";
  }
  if (action === "tableClose") {
    if (d.settings.salePolicy === "approval" && !can(member, "sales.approve"))
      fail(
        "O fechamento desta loja exige autorização do gerente ou administrador.",
      );
    if (!table.items.length) fail("Mesa sem itens. Use cancelar mesa vazia.");
    const paid = table.payments.reduce((n, p) => n + p.amount, 0),
      remaining = table.total - paid;
    const debts = payload.debts || [];
    if (!Array.isArray(debts) || debts.length > 100)
      fail("Devedores inválidos.");
    const seen = new Set();
    for (const debt of debts) {
      if (
        !Number.isSafeInteger(debt.amount) ||
        debt.amount <= 0 ||
        seen.has(debt.customerId) ||
        !d.customers.some((c) => c.id === debt.customerId && !c.archived)
      )
        fail("Selecione clientes devedores distintos e valores positivos.");
      seen.add(debt.customerId);
    }
    if (debts.reduce((n, debt) => n + debt.amount, 0) !== remaining)
      fail(
        "Distribua exatamente todo o valor restante entre os clientes devedores.",
      );
    const saleId = id(),
      allocations = new Map();
    for (const payment of table.payments.filter((p) => p.customerId)) {
      const old = allocations.get(payment.customerId) || {
        customerId: payment.customerId,
        amount: 0,
        debt: 0,
        outstanding: 0,
        payments: [],
      };
      old.amount += payment.amount;
      old.payments.push({ method: payment.method, amount: payment.amount });
      allocations.set(payment.customerId, old);
    }
    for (const debt of debts) {
      const old = allocations.get(debt.customerId) || {
        customerId: debt.customerId,
        amount: 0,
        debt: 0,
        outstanding: 0,
        payments: [],
      };
      old.amount += debt.amount;
      old.debt = debt.amount;
      allocations.set(debt.customerId, old);
    }
    const sale = {
      id: saleId,
      tableId: table.id,
      tableNickname: table.nickname,
      customerId: "",
      customerName: "Mesa • " + table.nickname,
      product: table.items.map((i) => i.product).join(", "),
      items: table.items.map((i) => ({ ...i })),
      payments: table.payments.map((p) => ({ ...p })),
      quantity: table.items.reduce((n, i) => n + i.quantity, 0),
      total: table.total,
      status: "completed",
      outstanding: remaining,
      date,
      allocations: [...allocations.values()],
    };
    d.sales.unshift(sale);
    for (const allocation of sale.allocations) {
      d.customerLedger.push({
        id: id(),
        kind: "sale",
        saleId,
        tableId: table.id,
        customerId: allocation.customerId,
        amount: -allocation.amount,
        description: "Consumo na mesa • " + table.nickname,
        date,
      });
      const received = allocation.payments.reduce((n, p) => n + p.amount, 0);
      if (received)
        d.customerLedger.push({
          id: id(),
          kind: "payment",
          saleId,
          allocationSaleId: saleId,
          customerId: allocation.customerId,
          amount: received,
          payments: allocation.payments,
          description: "Pagamento na mesa • " + table.nickname,
          date,
        });
      reconcileCustomer(d, allocation.customerId);
    }
    table.status = "closed";
    table.saleId = saleId;
    table.closedAt = date;
    table.debts = debts.map((debt) => ({ ...debt }));
  }
  table.events.push({
    requestId: payload.requestId,
    action,
    uid: user.uid,
    date,
  });
  table.version++;
  return true;
}
