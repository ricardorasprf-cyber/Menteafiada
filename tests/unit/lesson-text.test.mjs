import assert from "node:assert/strict";
import test from "node:test";
import { inlineSegments, parseLessonText } from "../../src/lib/lessonText.js";
import * as matematica from "../../content/courses/matematica-basica.mjs";
import * as ciencias from "../../content/courses/ciencias-natureza.mjs";
import * as redacao from "../../content/courses/redacao-dissertativa.mjs";
import * as estudo from "../../content/courses/estudo-ativo.mjs";

const COURSES = [matematica, ciencias, redacao, estudo];

test("marcação vira cabeçalhos, listas, dica e resposta", () => {
  const blocks = parseLessonText("Intro\ncontinua\n\n## Título\n- a\n- b\n1. um\n2. dois\n> dica\n**1.** Pergunta\nResposta: 42");
  assert.deepEqual(blocks.map((b) => b.type), ["p", "h2", "ul", "ol", "tip", "p", "answer"]);
  assert.equal(blocks[0].text, "Intro continua");
  assert.deepEqual(blocks[2].items, ["a", "b"]);
  assert.equal(blocks[6].text, "42");
});

test("texto antigo sem marcação continua como parágrafo", () => {
  assert.deepEqual(parseLessonText("Aula simples."), [{ type: "p", text: "Aula simples." }]);
  assert.deepEqual(parseLessonText(""), []);
  assert.deepEqual(parseLessonText(null), []);
});

test("negrito sem HTML", () => {
  assert.deepEqual(inlineSegments("a **b** c"), [
    { bold: false, text: "a " }, { bold: true, text: "b" }, { bold: false, text: " c" },
  ]);
  assert.deepEqual(inlineSegments("<b>x</b>"), [{ bold: false, text: "<b>x</b>" }]);
});

for (const { course, lessons } of COURSES) {
  test(`curso ${course.title}: campos e aulas completos`, () => {
    assert.ok(course.slug && course.title && course.description && course.category && course.format && course.icon);
    assert.equal(course.is_pro, false);
    assert.ok(course.workload_hours > 0);
    assert.ok(lessons.length >= 6);
    for (const lesson of lessons) {
      assert.ok(lesson.title && lesson.summary.length > 800, lesson.title);
      assert.ok(lesson.duration_minutes > 0, `${lesson.title}: sem duração`);
      const blocks = parseLessonText(lesson.summary);
      assert.ok(blocks.some((b) => b.type === "h2"), `${lesson.title}: sem subtítulo`);
      assert.ok(blocks.filter((b) => b.type === "answer").length >= 4, `${lesson.title}: poucos exercícios`);
      assert.equal((lesson.summary.match(/\*\*/g) || []).length % 2, 0, `${lesson.title}: negrito sem fechar`);
    }
  });
}

test("cursos têm títulos e slugs únicos", () => {
  assert.equal(new Set(COURSES.map((c) => c.course.title)).size, COURSES.length);
  assert.equal(new Set(COURSES.map((c) => c.course.slug)).size, COURSES.length);
});
