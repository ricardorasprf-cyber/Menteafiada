import assert from "node:assert/strict";
import test from "node:test";
import { normalizeSchoolName } from "../../src/lib/schoolName.js";

test("preserva a letra s e colapsa espaços", () => {
  assert.equal(normalizeSchoolName("  Escola   Assis  ", "Ana"), "Escola Assis");
  assert.equal(normalizeSchoolName("Colégio\tSão\nPaulo", "Ana"), "Colégio São Paulo");
});

test("nome curto, longo ou ausente usa o padrão", () => {
  assert.equal(normalizeSchoolName("A", "Ana Souza"), "Escola de Ana Souza");
  assert.equal(normalizeSchoolName("x".repeat(121), "Ana"), "Escola de Ana");
  assert.equal(normalizeSchoolName(undefined, "  ana@exemplo.com "), "Escola de ana@exemplo.com");
  assert.equal(normalizeSchoolName(null, ""), "Escola de gestor");
});

test("padrão nunca passa de 120 caracteres", () => {
  assert.ok(normalizeSchoolName("", "n".repeat(300)).length <= 120);
});
