import assert from "node:assert/strict";
import test from "node:test";
import {
  brasiliaDayStart,
  buildThemes,
  candidateQuestions,
  isPracticeQuestion,
  latestAnswers,
  parseExcludeList,
  pickQuestion,
  practiceCategory,
  practiceQuota,
  summarizeAnswers,
} from "../../src/lib/practice.js";
import { PLAN_LIMITS } from "../../src/lib/planLimits.js";
import { cleanQuestion } from "../../src/lib/quizValidation.js";

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

test("dia de Brasília começa às 03:00 UTC", () => {
  assert.equal(brasiliaDayStart(new Date("2026-12-10T15:00:00Z")).toISOString(), "2026-12-10T03:00:00.000Z");
  // 01:30 UTC ainda é o dia anterior em Brasília (22:30).
  assert.equal(brasiliaDayStart(new Date("2026-12-11T01:30:00Z")).toISOString(), "2026-12-10T03:00:00.000Z");
  assert.equal(brasiliaDayStart(new Date("2026-12-11T03:00:00Z")).toISOString(), "2026-12-11T03:00:00.000Z");
});

test("só múltipla escolha e verdadeiro/falso entram no treino", () => {
  assert.equal(isPracticeQuestion({ id: id(1), question_text: "Q", options: ["a", "b", "c", "d"] }), true);
  assert.equal(isPracticeQuestion({ id: id(1), question_text: "Q", options: '["a","b"]' }), true);
  assert.equal(isPracticeQuestion({ id: id(1), question_text: "Q", options: { type: "true_false", choices: ["V", "F"], correctIndex: 1 } }), true);
  assert.equal(isPracticeQuestion({ id: id(1), question_text: "Q", options: { type: "fill_blanks", bank: [] } }), false);
  assert.equal(isPracticeQuestion({ id: id(1), question_text: "Q", options: { type: "sequence_order" } }), false);
  assert.equal(isPracticeQuestion({ id: id(1), question_text: "Q", options: ["só uma", ""] }), false);
  assert.equal(isPracticeQuestion({ id: id(1), question_text: " ", options: ["a", "b"] }), false);
});

test("limite diário: Explorador 10, demais planos sem limite, consulta falha não bloqueia", () => {
  assert.deepEqual(practiceQuota(PLAN_LIMITS.free, 3), { daily: 10, used: 3, remaining: 7 });
  assert.deepEqual(practiceQuota(PLAN_LIMITS.free, 12), { daily: 10, used: 12, remaining: 0 });
  for (const key of ["student_pro", "creator_pro", "institutional", "owner"]) {
    assert.equal(practiceQuota(PLAN_LIMITS[key], 500).remaining, null, key);
  }
  assert.equal(practiceQuota({ ...PLAN_LIMITS.free, lookupFailed: true }, 50).remaining, null);
});

test("a última resposta decide se a questão está certa ou errada", () => {
  const latest = latestAnswers([
    { question_id: id(1), is_correct: false, answered_at: "2026-12-10T10:00:00Z" },
    { question_id: id(1), is_correct: true, answered_at: "2026-12-10T11:00:00Z" },
    { question_id: id(2), is_correct: true, answered_at: "2026-12-10T12:00:00Z" },
    { question_id: id(2), is_correct: false, answered_at: "2026-12-10T09:00:00Z" },
    { question_id: id(3), is_correct: false, answered_at: "2026-12-10T09:00:00Z" },
  ]);
  assert.equal(latest.get(id(1)).isCorrect, true);
  assert.equal(latest.get(id(2)).isCorrect, true);
  assert.equal(latest.get(id(3)).isCorrect, false);
});

const QUESTIONS = [
  { id: id(1), category: "História" },
  { id: id(2), category: "História" },
  { id: id(3), category: "História" },
  { id: id(4), category: "Atualidades" },
];
const LATEST = latestAnswers([
  { question_id: id(1), is_correct: true, answered_at: "2026-12-10T10:00:00Z" },
  { question_id: id(2), is_correct: false, answered_at: "2026-12-10T10:00:00Z" },
]);

test("temas em ordem alfabética, com progresso, acertos e erros pendentes", () => {
  assert.deepEqual(buildThemes(QUESTIONS, LATEST), [
    { category: "Atualidades", total: 1, answered: 0, correct: 0, errors: 0 },
    { category: "História", total: 3, answered: 2, correct: 1, errors: 1 },
  ]);
});

test("modos: novas, erros e todas, sem repetir as vistas na sessão", () => {
  const history = QUESTIONS.slice(0, 3);
  assert.deepEqual(candidateQuestions(history, LATEST, "new").map((q) => q.id), [id(3)]);
  assert.deepEqual(candidateQuestions(history, LATEST, "errors").map((q) => q.id), [id(2)]);
  assert.deepEqual(candidateQuestions(history, LATEST, "errors", [id(2)]), []);
  assert.deepEqual(candidateQuestions(history, LATEST, "all", [id(1)]).map((q) => q.id), [id(2), id(3)]);
});

test("no modo todas, as não respondidas vêm primeiro", () => {
  const history = QUESTIONS.slice(0, 3);
  const candidates = candidateQuestions(history, LATEST, "all");
  assert.equal(pickQuestion(candidates, LATEST, "all", () => 0).id, id(3));
  assert.equal(pickQuestion(candidates, LATEST, "all", () => 0.999).id, id(3));
  assert.equal(pickQuestion([], LATEST, "all"), null);
  const answeredOnly = candidateQuestions(history, LATEST, "all", [id(3)]);
  assert.ok([id(1), id(2)].includes(pickQuestion(answeredOnly, LATEST, "all", () => 0.999).id));
});

test("resumo do usuário conta só as respostas de hoje em Brasília", () => {
  const summary = summarizeAnswers([
    { is_correct: true, answered_at: "2026-12-10T04:00:00Z" },
    { is_correct: false, answered_at: "2026-12-10T02:59:00Z" },
  ], new Date("2026-12-10T03:00:00Z"));
  assert.deepEqual(summary, { answered: 2, correct: 1, today: 1 });
});

test("lista de exclusão aceita só UUIDs", () => {
  assert.deepEqual(parseExcludeList(`${id(1)},abc,${id(2)};drop`), [id(1)]);
  assert.deepEqual(parseExcludeList(null), []);
});

test("categoria vazia vira Conhecimentos Gerais", () => {
  assert.equal(practiceCategory({ category: "  " }), "Conhecimentos Gerais");
  assert.equal(practiceCategory({ category: "Direito" }), "Direito");
});

test("o comentário da questão é salvo pelo editor, com limite de 2000 caracteres", () => {
  const base = { question_text: "Q", options: ["a", "b"], correct_option: 1, time_seconds: 20 };
  assert.equal(cleanQuestion({ ...base, explanation: "  Porque sim.  " }).explanation, "Porque sim.");
  assert.equal(cleanQuestion({ ...base, explanation: "   " }).explanation, null);
  assert.equal(cleanQuestion(base).explanation, null);
  assert.equal(cleanQuestion({ ...base, explanation: "x".repeat(2001) }), null);
});
