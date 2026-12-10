import assert from "node:assert/strict";
import { test } from "node:test";
import { parseProductVoice } from "../src/domain/productVoice.js";

test("separa a descrição do nome do produto na nota na mesma fala", () => {
  const { fields } = parseProductVoice(
    "família do produto coca-cola descrição do produto refrigerante coca-cola lata 330 ml original nome do produto na nota coca-cola lata 350 ml",
  );

  assert.equal(fields.description, "refrigerante coca-cola lata 330 ml original");
  assert.equal(fields.invoiceName, "coca-cola lata 350 ml");
});
