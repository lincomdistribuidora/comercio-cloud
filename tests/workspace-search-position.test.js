import test from "node:test";
import assert from "node:assert/strict";
import { workspaceSearchPosition } from "../src/domain/workspaceSearchPosition.js";

test("busca abre junto à lupa e respeita as bordas", () => {
  const p = workspaceSearchPosition({ left: 300, right: 340, top: 40, bottom: 80 }, { width: 1200, height: 800 }, 280);
  assert.equal(p.left, 300);
  assert.equal(p.top, 88);
  assert.equal(p.origin, "top left");
  const edge = workspaceSearchPosition({ left: 1140, right: 1180, top: 700, bottom: 740 }, { width: 1200, height: 800 }, 280);
  assert.equal(edge.origin, "bottom right");
  assert.ok(edge.left + edge.width <= 1188);
  assert.ok(edge.top + 280 <= 700);
});

test("busca cabe em telas estreitas", () => {
  const p = workspaceSearchPosition({ left: 140, right: 180, top: 20, bottom: 60 }, { width: 320, height: 500 }, 700);
  assert.ok(p.left >= 12);
  assert.ok(p.left + p.width <= 308);
  assert.ok(p.top + p.maxHeight <= 488);
});
