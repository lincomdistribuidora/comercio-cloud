import test from "node:test";
import assert from "node:assert/strict";
import { initialProductVoiceWindow, productVoiceWindow, productVoicePosition } from "../src/domain/productVoiceWindow.js";

test("Órbit abre compacto, expande, recolhe e restaura a visualização anterior", () => {
  let state = productVoiceWindow(initialProductVoiceWindow, "restore");
  assert.deepEqual(state, { view:"compact", restore:"compact" });
  state = productVoiceWindow(state, "expand");
  assert.equal(state.view,"expanded");
  state = productVoiceWindow(state, "minimize");
  assert.deepEqual(state,{view:"minimized",restore:"expanded"});
  assert.equal(productVoiceWindow(state,"open"),state);
  state = productVoiceWindow(state,"restore");
  assert.equal(state.view,"expanded");
  state = productVoiceWindow(state,"compact");
  assert.equal(productVoiceWindow(productVoiceWindow(state,"minimize"),"restore").view,"compact");
  assert.deepEqual(productVoiceWindow(state,"close"),initialProductVoiceWindow);
  assert.equal(productVoiceWindow(initialProductVoiceWindow,"minimize"),initialProductVoiceWindow);
  assert.equal(productVoiceWindow(initialProductVoiceWindow,"open").view,"compact");
});

test("card arrastado permanece no viewport após rotação e teclado virtual", () => {
  const viewport={left:0,top:0,width:360,height:800};
  const card={width:344,height:300};
  assert.deepEqual(productVoicePosition(null,viewport,card),{x:8,y:412});
  assert.deepEqual(productVoicePosition({x:-70,y:900},viewport,card),{x:8,y:492});
  assert.deepEqual(productVoicePosition({x:500,y:900},{left:12,top:40,width:320,height:460},{width:304,height:300}),{x:20,y:192});
  assert.deepEqual(productVoicePosition({x:100,y:100},{left:0,top:0,width:320,height:200},{width:350,height:250}),{x:8,y:8});
});
