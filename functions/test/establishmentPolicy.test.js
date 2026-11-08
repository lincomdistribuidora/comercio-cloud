import test from "node:test";
import assert from "node:assert/strict";
import { assertEstablishmentArchiveAllowed } from "../src/domain/establishmentPolicy.js";

test("permite arquivar quando a conta mantém outra empresa ativa", () => {
  assert.doesNotThrow(() => assertEstablishmentArchiveAllowed({
    confirmName: "Matriz",
    targetName: "Matriz",
    reactivate: false,
    activeOwnedCount: 2,
    activeChildCount: 0,
  }));
});

test("impede arquivar a última empresa ativa", () => {
  assert.throws(
    () => assertEstablishmentArchiveAllowed({
      confirmName: "Matriz",
      targetName: "Matriz",
      reactivate: false,
      activeOwnedCount: 1,
      activeChildCount: 0,
    }),
    /Mantenha ao menos uma empresa ativa/,
  );
});

test("impede arquivar uma matriz com filial ativa", () => {
  assert.throws(
    () => assertEstablishmentArchiveAllowed({
      confirmName: "Matriz",
      targetName: "Matriz",
      reactivate: false,
      activeOwnedCount: 2,
      activeChildCount: 1,
    }),
    /Arquive as filiais primeiro/,
  );
});

test("exige confirmação exata do nome e permite reativação", () => {
  assert.throws(
    () => assertEstablishmentArchiveAllowed({
      confirmName: "matriz",
      targetName: "Matriz",
      reactivate: true,
      activeOwnedCount: 0,
      activeChildCount: 0,
    }),
    /Confirme o nome exato/,
  );
  assert.doesNotThrow(() => assertEstablishmentArchiveAllowed({
    confirmName: "Matriz",
    targetName: "Matriz",
    reactivate: true,
    activeOwnedCount: 0,
    activeChildCount: 0,
  }));
});

test("impede reativar filial enquanto a matriz estiver arquivada", () => {
  assert.throws(
    () => assertEstablishmentArchiveAllowed({
      confirmName: "Filial",
      targetName: "Filial",
      reactivate: true,
      activeOwnedCount: 0,
      activeChildCount: 0,
      parentArchived: true,
    }),
    /Reative a empresa matriz/,
  );
});
