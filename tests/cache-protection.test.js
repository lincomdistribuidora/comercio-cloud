import test from "node:test";
import assert from "node:assert/strict";
import { cacheProtectionOptedOut, inspectClientStorage, requestPersistentStorage, setCacheProtectionOptOut } from "../src/infrastructure/clientStorage.js";

test("dispensar proteção não apaga dados nem simula revogação do navegador", async () => {
  const map = new Map([["venda-pendente","preservada"]]);
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis,"navigator");
  let requests = 0;
  Object.defineProperty(globalThis,"localStorage",{ configurable:true, value:{
    getItem:key=>map.get(key) ?? null,
    setItem:(key,value)=>map.set(key,value),
  } });
  Object.defineProperty(globalThis,"navigator",{ configurable:true, value:{storage:{
    estimate:async()=>({usage:10,quota:1_000_000_000}),
    persisted:async()=>true,
    persist:async()=>{ requests++; return true; },
  }} });
  try {
    setCacheProtectionOptOut(true);
    assert.equal(cacheProtectionOptedOut(),true);
    assert.equal((await inspectClientStorage()).persisted,true);
    assert.equal((await inspectClientStorage()).protectionOptedOut,true);
    assert.equal(await requestPersistentStorage(),false);
    assert.equal(requests,0);
    assert.equal(map.get("venda-pendente"),"preservada");
    assert.equal(await requestPersistentStorage({userInitiated:true}),true);
    assert.equal(requests,1);
    assert.equal((await inspectClientStorage()).protectionOptedOut,false);
    assert.equal(map.get("venda-pendente"),"preservada");
  } finally {
    setCacheProtectionOptOut(false);
    if (previousStorage) Object.defineProperty(globalThis,"localStorage",previousStorage);
    else delete globalThis.localStorage;
    if (previousNavigator) Object.defineProperty(globalThis,"navigator",previousNavigator);
    else delete globalThis.navigator;
  }
});
