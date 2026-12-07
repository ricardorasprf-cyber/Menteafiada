import assert from "node:assert/strict";
import test from "node:test";
import { inlineSegments, parseLessonText } from "../../src/lib/lessonText.js";
import { course, lessons } from "../../content/courses/matematica-basica.mjs";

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

test("curso de Matemática: campos e aulas completos", () => {
  assert.ok(course.title && course.description && course.category && course.format && course.icon);
  assert.equal(course.is_pro, false);
  assert.ok(lessons.length >= 6);
  for (const lesson of lessons) {
    assert.ok(lesson.title && lesson.summary.length > 800, lesson.title);
    const blocks = parseLessonText(lesson.summary);
    assert.ok(blocks.some((b) => b.type === "h2"), `${lesson.title}: sem subtítulo`);
    assert.ok(blocks.filter((b) => b.type === "answer").length >= 4, `${lesson.title}: poucos exercícios`);
    assert.equal((lesson.summary.match(/\*\*/g) || []).length % 2, 0, `${lesson.title}: negrito sem fechar`);
  }
});
