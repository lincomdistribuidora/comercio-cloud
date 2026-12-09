import test from "node:test";
import assert from "node:assert/strict";
import { markSupportTicketsSeen, shouldShowSupportShortcut, unreadSupportTickets } from "../src/domain/supportIndicator.js";

test("chamado aberto mantém o atalho visível mesmo depois de visto", () => {
  const tickets = [{ id: "one", status: "open", updatedAt: "2026-12-07T10:00:00.000Z" }];
  const seen = markSupportTicketsSeen(tickets);
  assert.equal(unreadSupportTickets(tickets, seen).length, 0);
  assert.equal(shouldShowSupportShortcut(tickets, seen), true);
});

test("chamado concluído fica destacado até o usuário ver a atualização e então some", () => {
  const tickets = [{ id: "one", status: "closed", updatedAt: "2026-12-07T10:00:00.000Z" }];
  assert.equal(shouldShowSupportShortcut(tickets, {}), true);
  const seen = markSupportTicketsSeen(tickets);
  assert.equal(unreadSupportTickets(tickets, seen).length, 0);
  assert.equal(shouldShowSupportShortcut(tickets, seen), false);
});

test("atualização posterior em chamado visto volta a destacar o atalho", () => {
  const old = [{ id: "one", status: "closed", updatedAt: "2026-12-07T10:00:00.000Z" }];
  const seen = markSupportTicketsSeen(old);
  const updated = [{ id: "one", status: "closed", updatedAt: "2026-12-07T11:00:00.000Z" }];
  assert.equal(unreadSupportTickets(updated, seen).length, 1);
  assert.equal(shouldShowSupportShortcut(updated, seen), true);
});

test("chamado em andamento aparece, e nenhum chamado fechado e visto não aparece", () => {
  const active = [{ id: "active", status: "in_progress", updatedAt: 1000 }];
  assert.equal(shouldShowSupportShortcut(active, markSupportTicketsSeen(active)), true);
  const closed = [{ id: "closed", status: "resolved", updatedAt: 1000 }];
  assert.equal(shouldShowSupportShortcut(closed, markSupportTicketsSeen(closed)), false);
});
