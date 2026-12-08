import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const source = fs.readFileSync(new URL("../../src/app/game/play/page.js", import.meta.url), "utf8");

test("tela do aluno: a imagem da questão é declarada antes de qualquer uso (evita erro de inicialização)", () => {
  const declaration = source.indexOf("const questionImage =");
  assert.ok(declaration > 0, "declaração de questionImage encontrada");
  const uses = [...source.matchAll(/\{questionImage\}|image=\{questionImage\}/g)].map((m) => m.index);
  assert.ok(uses.length > 0, "a imagem é usada na tela");
  for (const index of uses) assert.ok(index > declaration, "questionImage usado antes de ser declarado");
  const firstReturn = source.search(/^ {4}return \($/m);
  assert.ok(firstReturn > 0, "primeiro return da tela encontrado");
  assert.ok(declaration < firstReturn, "a declaração precisa vir antes do primeiro return da tela");
});
