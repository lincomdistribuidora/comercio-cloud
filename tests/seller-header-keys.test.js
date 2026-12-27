import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("calculadora e status de conexão têm chaves React distintas no mesmo cabeçalho", () => {
  const app = readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
  const keys = [...app.matchAll(/<(SellerCalculatorTools|ConnectionStatus)\s+key=\{"([^"]+)"\s*\+\s*workspaceContextKey\}/g)]
    .map(([, component, prefix]) => ({ component, prefix }));
  const calculator = keys.filter(key => key.component === "SellerCalculatorTools");
  const connection = keys.filter(key => key.component === "ConnectionStatus");
  assert.equal(calculator.length,1);
  assert.equal(connection.length,2);
  for (const key of connection) assert.notEqual(key.prefix,calculator[0].prefix);
  // As duas chaves continuam vinculadas ao usuário e à empresa, para evitar
  // compartilhar rascunhos ou informações entre sessões/estabelecimentos.
  assert.match(app,/const workspaceContextKey = `\$\{w\.user\?\.uid \|\| ""\}:\$\{w\.tenantId \|\| ""\}`/);
});
