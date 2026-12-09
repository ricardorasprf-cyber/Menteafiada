import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { publicQuestion, revealedOption } from "../../src/lib/questionPrivacy.js";
import { gradeAnswer } from "../../src/lib/liveGrading.js";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const base = { id: "q-1", quiz_id: "quiz-1", question_text: "Pergunta?", image_url: null, time_seconds: 20, question_order: 1 };
const KEY_FIELDS = /correct_option|correctIndex|correctSequence|correctOrder/;

test("múltipla escolha: alternativas sem a resposta certa", () => {
  const q = { ...base, options: ["A", "B", "C", "D"], correct_option: 2 };
  const pub = publicQuestion(q);
  assert.deepEqual(pub.options, ["A", "B", "C", "D"]);
  assert.doesNotMatch(JSON.stringify(pub), KEY_FIELDS);
  assert.equal(revealedOption(q), 2);
});

test("verdadeiro ou falso: sem correctIndex", () => {
  const q = { ...base, options: { type: "true_false", correctIndex: 1 }, correct_option: 1 };
  const pub = publicQuestion(q);
  assert.equal(pub.options.type, "true_false");
  assert.doesNotMatch(JSON.stringify(pub), KEY_FIELDS);
  assert.equal(revealedOption(q), 1);
});

test("lacunas: banco de palavras embaralhado, sem a sequência certa", () => {
  const q = { ...base, options: { type: "fill_blanks", correctSequence: ["sol", "lua"], bank: ["sol", "lua", "mar", "céu"] } };
  const pub = publicQuestion(q);
  assert.doesNotMatch(JSON.stringify(pub), KEY_FIELDS);
  assert.deepEqual([...pub.options.bank].sort(), ["céu", "lua", "mar", "sol"]);
  assert.notDeepEqual(pub.options.bank, q.options.bank, "não chega na ordem gravada");
  assert.deepEqual(publicQuestion(q).options.bank, pub.options.bank, "ordem estável entre recargas");
  assert.equal(revealedOption(q), null);
});

test("ordenação: itens embaralhados, nunca na ordem certa", () => {
  for (const order of [["1", "2"], ["a", "b", "c"], ["um", "dois", "três", "quatro", "cinco"]]) {
    const q = { ...base, id: `q-${order.length}`, options: { type: "sequence_order", correctOrder: order } };
    const pub = publicQuestion(q);
    assert.doesNotMatch(JSON.stringify(pub), KEY_FIELDS);
    assert.deepEqual([...pub.options.items].sort(), [...order].sort());
    assert.notDeepEqual(pub.options.items, order, `ordem certa exposta: ${order}`);
  }
});

test("a correção no servidor continua usando o gabarito completo do banco", () => {
  const q = { ...base, options: { type: "sequence_order", correctOrder: ["a", "b", "c"] } };
  assert.equal(gradeAnswer(q, { sequence: ["a", "b", "c"] }).isCorrect, true);
  assert.equal(gradeAnswer(q, { sequence: publicQuestion(q).options.items }).isCorrect, false);
});

test("rota pública de perguntas: sem gabarito e revelação só com o tempo esgotado", () => {
  const route = read("src/app/api/game/questions/route.js");
  assert.match(route, /questions\.map\(publicQuestion\)/);
  assert.equal((route.match(/questions\.map\(publicQuestion\)/g) || []).length, 2, "partida ao vivo e Arena");
  assert.match(route, /if \(!answerRevealed\(session\) \|\| Number\(session\.current_question_index \|\| 0\) !== index\) \{\s*return fail\("not_revealed", 403\);/);
  assert.doesNotMatch(route, /NextResponse\.json\(\{[^}]*questions(?!\.map)[,\s}]/, "nunca devolve a lista crua");
});

test("leitura completa do professor exige login e permissão", () => {
  const route = read("src/app/api/quizzes/route.js");
  const get = route.slice(route.indexOf("export async function GET"), route.indexOf("export async function POST"));
  assert.match(get, /if \(!requester\) return fail\("unauthenticated", 401\);/);
  assert.match(get, /const allowed = quiz\.created_by === requester\.userId \|\| requester\.isOwner \|\| quiz\.is_public \|\| quiz\.is_official \|\| quiz\.id === DEMO_QUIZ_ID;\s*if \(!allowed\) return fail\("forbidden", 403\);/);
});

test("navegador não lê mais o gabarito direto do banco", () => {
  for (const path of ["src/app/game/play/page.js", "src/app/arena/[pin]/page.js", "src/app/game/host/page.js", "src/app/dashboard/quizzes/page.js"]) {
    const page = read(path);
    assert.doesNotMatch(page, /from\("questions"\)|public_quiz_questions/, path);
  }
  const play = read("src/app/game/play/page.js");
  assert.doesNotMatch(play, /correctSequence|correctIndex|currentOptionsData\?\.correctOrder \|\| \[\]\}/, "tela do aluno sem gabarito local");
  assert.match(play, /\/api\/game\/questions\?sessionId=\$\{encodeURIComponent\(session\.id\)\}&reveal=/);
});
