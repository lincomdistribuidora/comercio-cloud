import test from "node:test";
import assert from "node:assert/strict";
import { calculatorSession, initialCalculatorSession } from "../src/domain/calculatorSession.js";

const open = (state, mode) => calculatorSession(state, { type: "open", mode });
const close = (state, keep) => calculatorSession(state, { type: "close", keep });

test("abre a calculadora comum e mantém sua instância ao fechar com valores", () => {
  const initial = initialCalculatorSession();
  assert.deepEqual(initial.mounted, { basic:false, quote:false });
  const basic = open(initial);
  assert.equal(basic.active, "basic");
  const hidden = close(basic,true);
  assert.equal(hidden.active,null);
  assert.equal(hidden.mounted,basic.mounted);
  assert.deepEqual(open(hidden),basic);
});

test("reabre a última calculadora utilizada e conserva a outra ao alternar", () => {
  const both = open(open(initialCalculatorSession()),"quote");
  assert.deepEqual(both.mounted,{basic:true,quote:true});
  const hidden = close(both,true);
  assert.equal(hidden.active,null);
  assert.equal(open(hidden).active,"quote");
  assert.deepEqual(open(open(hidden),"basic").mounted,{basic:true,quote:true});
});

test("descartar reinicia apenas a calculadora atual e mantém o outro rascunho", () => {
  const both = open(open(initialCalculatorSession()),"quote");
  const cleared = close(both,false);
  assert.equal(cleared.active,null);
  assert.deepEqual(cleared.mounted,{basic:true,quote:false});
  assert.equal(open(cleared).active,"quote");
  assert.deepEqual(close(open(cleared,"basic"),false).mounted,{basic:false,quote:false});
});

test("uma nova sessão de vendedor não herda os valores da anterior", () => {
  const prior = close(open(open(initialCalculatorSession()),"quote"),true);
  assert.deepEqual(prior.mounted,{basic:true,quote:true});
  assert.deepEqual(initialCalculatorSession(),{active:null,lastMode:"basic",mounted:{basic:false,quote:false}});
});
