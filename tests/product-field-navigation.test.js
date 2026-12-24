import test from "node:test";
import assert from "node:assert/strict";
import { revealProductField } from "../src/application/productFieldNavigation.js";

test("abre somente os cards ancestrais, de fora para dentro, e posiciona o cursor", () => {
  const actions = [];
  const form = { elements: { namedItem: name => name === "price" ? field : null } };
  function card(parentElement, name, initiallyOpen = false) {
    let open = initiallyOpen;
    return { tagName: "DETAILS", parentElement, get open() { return open; },
      set open(value) { open = value; actions.push(name); } };
  }
  const manual = card(form, "manual");
  const pricing = card(manual, "pricing");
  const price = card(pricing, "price");
  const sibling = card(manual, "discounts");
  const field = { form, parentElement: { tagName:"DIV", parentElement:price }, type:"number",
    focus(options) { assert.deepEqual(options, { preventScroll: true }); actions.push("focus"); },
    scrollIntoView(options) { assert.equal(options.block, "center"); actions.push("scroll"); } };
  assert.equal(revealProductField(form, "price"), true);
  assert.deepEqual(actions, ["manual", "pricing", "price", "focus", "scroll"]);
  assert.equal(sibling.open, false);
  actions.length = 0;
  assert.equal(revealProductField(form, "price"), true);
  assert.deepEqual(actions, ["focus", "scroll"]);
  assert.equal(revealProductField(form, "missing"), false);
});
test("não tenta focar campo oculto por tipo, desabilitado ou de outro formulário", () => {
  const form = { elements: { namedItem: () => field } };
  const field = { form, type:"hidden" };
  assert.equal(revealProductField(form, "name"), false);
  field.type = "text"; field.disabled = true;
  assert.equal(revealProductField(form, "name"), false);
  field.disabled = false; field.form = {};
  assert.equal(revealProductField(form, "name"), false);
  assert.equal(revealProductField(null, "name"), false);
});
