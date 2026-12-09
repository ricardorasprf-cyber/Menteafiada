import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { QUIZ_CATEGORIES } from "../../src/constants/categories.js";
import { cleanQuestion } from "../../src/lib/quizValidation.js";
import { buildSeedSql, stableUuid } from "../../scripts/seed-quizzes-fundador.mjs";

const root = new URL("../../", import.meta.url);
const seed = JSON.parse(readFileSync(new URL("supabase/seeds/quizzes-fundador.json", root), "utf8"));
const credits = JSON.parse(readFileSync(new URL("supabase/seeds/quiz-images-credits.json", root), "utf8"));

test("um quiz por categoria, 10 questões: 7 fáceis, 2 médias e 1 difícil", () => {
  assert.deepEqual(seed.quizzes.map((q) => q.category).sort(), QUIZ_CATEGORIES.map((c) => c.id).sort());
  for (const quiz of seed.quizzes) {
    const levels = quiz.questions.map((q) => q.level);
    assert.equal(levels.length, 10, quiz.slug);
    assert.equal(levels.filter((l) => l === "fácil").length, 7, quiz.slug);
    assert.equal(levels.filter((l) => l === "médio").length, 2, quiz.slug);
    assert.equal(levels.filter((l) => l === "difícil").length, 1, quiz.slug);
  }
});

test("cada questão tem 4 alternativas distintas, imagem e crédito", () => {
  for (const quiz of seed.quizzes) {
    quiz.questions.forEach((q, i) => {
      const key = `${quiz.slug}/${String(i + 1).padStart(2, "0")}`;
      assert.equal(new Set(q.options).size, 4, key);
      assert.ok(Number.isInteger(q.correct) && q.correct >= 0 && q.correct <= 3, key);
      assert.ok(existsSync(new URL(`public/quiz/${key}.webp`, root)), `${key}.webp`);
      assert.ok(credits[key]?.license && credits[key]?.source, `crédito de ${key}`);
    });
  }
});

test("o SQL usa ids fixos, URL absoluta e não sobrescreve dados", () => {
  const sql = buildSeedSql(seed, "https://menteafiada.net/");
  assert.equal((sql.match(/^insert into quizzes /gm) || []).length, 8);
  assert.equal((sql.match(/^insert into questions /gm) || []).length, 80);
  assert.equal((sql.match(/on conflict \(id\) do nothing;$/gm) || []).length, 88);
  assert.doesNotMatch(sql, /\b(delete|update|drop|truncate)\b/i);
  assert.match(sql, /'https:\/\/menteafiada\.net\/quiz\/historia\/01\.webp'/);
  assert.equal(stableUuid("historia"), stableUuid("historia"));
  assert.match(stableUuid("historia"), /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.throws(() => buildSeedSql(seed, "menteafiada.net"));
});

test("as questões passam na mesma validação do editor de quizzes", () => {
  for (const quiz of seed.quizzes) {
    quiz.questions.forEach((q, i) => {
      const clean = cleanQuestion({
        question_text: q.text, options: q.options, correct_option: q.correct, time_seconds: 20,
        image_url: `https://menteafiada.net/quiz/${quiz.slug}/${String(i + 1).padStart(2, "0")}.webp`,
      });
      assert.ok(clean, `${quiz.slug}/${i + 1}`);
    });
  }
});
