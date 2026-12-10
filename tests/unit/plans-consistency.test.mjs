import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PLAN_LIMITS } from "../../src/lib/planLimits.js";
import { plansCopy } from "../../src/locales/plansCopy.js";

const page = readFileSync(new URL("../../src/app/planos/page.js", import.meta.url), "utf8");

// Linha da tabela comparativa: { feature: "...", free: "...", student: "...", creator: "...", school: "..." }
function matrixRow(feature) {
  const block = page.slice(page.indexOf(`feature: "${feature}"`)).split("}")[0];
  return Object.fromEntries([...block.matchAll(/(free|student|creator|school):\s*"([a-z0-9_]+)"/g)].map((m) => [m[1], m[2]]));
}
const ptText = (key) => {
  assert.ok(plansCopy[key], `texto ausente: ${key}`);
  return plansCopy[key][0];
};
const number = (text) => Number(String(text).match(/\d[\d.]*/)?.[0].replace(/\./g, ""));

const PLANS = { free: "free", student: "student_pro", creator: "creator_pro", school: "institutional" };

test("página de planos: o limite de alunos por sala é o mesmo que o site aplica", () => {
  const row = matrixRow("plans_matrix_limit");
  for (const [column, plan] of Object.entries(PLANS)) {
    assert.equal(number(ptText(row[column])), PLAN_LIMITS[plan].maxPlayersPerRoom, `${plan}: tabela diz "${ptText(row[column])}"`);
  }
});

test("página de planos: o limite de quizzes dos planos com cota é o mesmo que o site aplica", () => {
  const row = matrixRow("plans_matrix_quizzes");
  for (const column of ["free", "student"]) {
    assert.equal(number(ptText(row[column])), PLAN_LIMITS[PLANS[column]].maxQuizzes, `${column}: tabela diz "${ptText(row[column])}"`);
  }
  for (const column of ["creator", "school"]) assert.equal(PLAN_LIMITS[PLANS[column]].maxQuizzes, Infinity);
});

test("página de planos: o limite de salas ao vivo criadas é o mesmo que o site aplica", () => {
  const row = matrixRow("plans_matrix_rooms");
  for (const column of ["free", "student"]) {
    assert.equal(number(ptText(row[column])), PLAN_LIMITS[PLANS[column]].maxLiveRooms, `${column}: tabela diz "${ptText(row[column])}"`);
  }
  for (const column of ["creator", "school"]) {
    assert.equal(row[column], "shared_unlimited");
    assert.equal(PLAN_LIMITS[PLANS[column]].maxLiveRooms, Infinity);
  }
});

test("página de planos: o limite diário da Arena de Questões é o mesmo que o site aplica", () => {
  const row = matrixRow("plans_matrix_practice");
  assert.equal(number(ptText(row.free)), PLAN_LIMITS[PLANS.free].practiceDailyLimit, `free: tabela diz "${ptText(row.free)}"`);
  for (const column of ["student", "creator", "school"]) {
    assert.equal(row[column], "shared_unlimited");
    assert.equal(PLAN_LIMITS[PLANS[column]].practiceDailyLimit, Infinity);
  }
});

test("página de planos: o gerador com IA aparece só para os planos que o site libera", () => {
  const row = matrixRow("plans_matrix_ai");
  for (const [column, plan] of Object.entries(PLANS)) {
    assert.equal(row[column] !== undefined, PLAN_LIMITS[plan].canUseAiGenerator, `${column}: tabela e regra divergem`);
  }
});

test("cards dos planos: os itens de participantes repetem o limite aplicado", () => {
  const cardKeys = [...page.matchAll(/"(plans_feature_\d+)"/g)].map((m) => m[1]);
  const limits = new Set(Object.values(PLANS).map((plan) => PLAN_LIMITS[plan].maxPlayersPerRoom));
  assert.ok(cardKeys.length >= 3);
  for (const key of cardKeys) assert.ok(limits.has(number(ptText(key))), `${key}: "${ptText(key)}" não bate com nenhum limite`);
});

test("cards dos planos: selos em linguagem humana, traduzidos, sem rótulos internos", () => {
  assert.ok(!/roleTag|student_free|creator_free|manager \+/.test(page), "rótulo interno ainda na página");
  const badges = [...page.matchAll(/badge:\s*"([a-z_]+)"/g)].map((m) => m[1]);
  assert.equal(badges.length, 4);
  for (const key of badges) {
    assert.equal(plansCopy[key]?.length, 4, `${key} nos 4 idiomas`);
    for (const text of plansCopy[key]) assert.ok(text && !/_/.test(text), `${key}: "${text}"`);
  }
});
