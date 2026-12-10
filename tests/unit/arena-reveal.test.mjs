import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createContext, SourceTextModule, SyntheticModule } from "node:vm";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");
const [routeSource, engineSource, privacySource, gradingSource, revealSource] = await Promise.all([
  read("src/app/api/game/questions/route.js"),
  read("src/lib/arenaEngine.js"),
  read("src/lib/questionPrivacy.js"),
  read("src/lib/liveGrading.js"),
  read("src/lib/answerReveal.js"),
]);

const QUESTIONS = [
  { id: "q1", quiz_id: "quiz", question_text: "Um", options: ["a", "b", "c"], correct_option: 2, question_order: 1 },
  { id: "q2", quiz_id: "quiz", question_text: "Dois", options: ["a", "b"], correct_option: 0, question_order: 2 },
];

async function setup(room) {
  const context = createContext({ console: { error: () => {} }, URL, Date });
  const db = {
    from(table) {
      const builder = {
        select: () => builder, eq: () => builder, order: () => builder,
        maybeSingle: async () => ({ data: table === "game_rooms" ? room : null, error: null }),
        then: (resolve) => resolve({ data: table === "questions" ? QUESTIONS : [], error: null }),
      };
      return builder;
    },
  };
  const synthetic = (exports) => new SyntheticModule(Object.keys(exports), function () {
    for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
  }, { context });
  const modules = {
    "next/server": synthetic({ NextResponse: Response }),
    "@/lib/serverPlan": synthetic({ getServiceDatabase: () => db }),
    "@/lib/answerReveal": new SourceTextModule(revealSource, { context }),
    "@/lib/arenaEngine": new SourceTextModule(engineSource, { context }),
    "@/lib/questionPrivacy": new SourceTextModule(privacySource, { context }),
    "./liveGrading.js": new SourceTextModule(gradingSource, { context }),
  };
  const linker = (specifier) => {
    assert.ok(Object.hasOwn(modules, specifier), `Dependência inesperada: ${specifier}`);
    return modules[specifier];
  };
  const route = new SourceTextModule(routeSource, { context });
  await route.link(linker);
  await route.evaluate();
  return async (query) => {
    const response = await route.namespace.GET(new Request(`http://fixture.invalid/api/game/questions?roomId=123&${query}`));
    return { status: response.status, body: await response.json() };
  };
}

const started = (secondsAgo) => new Date(Date.now() - secondsAgo * 1000).toISOString();
const arenaRoom = (extra) => ({ id: 123, quiz_id: "quiz", is_arena: true, status: "in_progress", current_question_index: 0, ...extra });

test("Arena: a resposta certa da questão atual fica fechada durante os 60 s", async () => {
  const get = await setup(arenaRoom({ question_started_at: started(30) }));
  const res = await get("reveal=0");
  assert.equal(res.status, 403);
  assert.equal(res.body.correctOption, undefined);
});

test("Arena: depois dos 60 s, a resposta certa da questão atual é liberada", async () => {
  const get = await setup(arenaRoom({ question_started_at: started(62) }));
  assert.deepEqual((await get("reveal=0")).body, { questionIndex: 0, correctOption: 2 });
});

test("Arena: questão futura nunca é revelada; as anteriores sim", async () => {
  const get = await setup(arenaRoom({ current_question_index: 1, question_started_at: started(5) }));
  assert.equal((await get("reveal=1")).status, 403);
  assert.equal((await get("reveal=0")).body.correctOption, 2);
});

test("Arena: revisão completa só com a batalha encerrada", async () => {
  const running = await setup(arenaRoom({ question_started_at: started(62) }));
  assert.equal((await running("reveal=all")).status, 403);
  const finished = await setup(arenaRoom({ status: "finished", current_question_index: 1, question_started_at: started(300) }));
  assert.deepEqual((await finished("reveal=all")).body, { correctOptions: [2, 0] });
});

test("sala que não é da Arena não usa a revelação por sala", async () => {
  const get = await setup(arenaRoom({ is_arena: false, status: "finished" }));
  assert.equal((await get("reveal=all")).status, 403);
});

test("lista de perguntas da sala continua sem gabarito", async () => {
  const get = await setup(arenaRoom({ question_started_at: started(62) }));
  const res = await get("");
  assert.equal(res.status, 200);
  assert.doesNotMatch(JSON.stringify(res.body), /correct_option|correctIndex/);
});
