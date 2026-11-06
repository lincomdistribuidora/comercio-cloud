import test from "node:test";
import assert from "node:assert/strict";
import { rateFor, recordPayment } from "../src/domain/partnerLedger.js";

test("faixas consideram somente clientes ativos e atingem 20% a partir de 20", () => {
  assert.deepEqual(
    [0,1,5,9,10,14,15,19,20,21,100].map(rateFor),
    [0,5,5,5,10,10,15,15,20,20,20],
  );
  const stores = Array.from({length:11}, (_,i) => ({id:String(i), partner:i===10?"b":"a", active:i!==9}));
  const first = recordPayment(stores, [], "0", 10001, "p1");
  stores[9].active = true;
  assert.equal(first.commission,500);
  assert.equal(recordPayment(stores,[first],"0",10001,"p2").commission,1000);
  assert.throws(() => recordPayment(stores,[first],"0",10001,"p1"));
});
