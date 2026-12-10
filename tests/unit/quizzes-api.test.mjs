import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createContext, SourceTextModule, SyntheticModule } from 'node:vm';

const [routeSource, validationSource] = await Promise.all([
  readFile(new URL('../../src/app/api/quizzes/route.js', import.meta.url), 'utf8'),
  readFile(new URL('../../src/lib/quizValidation.js', import.meta.url), 'utf8'),
]);

const OWN_QUIZ = '00000000-0000-4000-8000-00000000a001';
const OTHER_QUIZ = '00000000-0000-4000-8000-00000000a002';
const PUBLIC_QUIZ = '00000000-0000-4000-8000-00000000a003';
const OFFICIAL_QUIZ = "00000000-0000-4000-8000-00000000a004";
const OTHER_QUESTION = '00000000-0000-4000-8000-00000000b002';
const question = (text = 'Pergunta sintética') => ({ question_text: text, options: ['A', 'B'], correct_option: 0, time_seconds: 20 });

// Banco em memória com a parte da API do supabase-js que a rota usa.
function createDatabase() {
  const tables = {
    quizzes: [
      { id: OWN_QUIZ, created_by: 'user-a', title: 'Meu quiz', category: 'Geral', is_public: false, is_official: false },
      { id: OTHER_QUIZ, created_by: 'user-b', title: 'Quiz alheio', category: 'Geral', is_public: false, is_official: false },
      { id: PUBLIC_QUIZ, created_by: 'user-b', title: 'Quiz público', category: 'Geral', is_public: true, is_official: false },
      { id: OFFICIAL_QUIZ, created_by: 'owner', title: 'Quiz oficial', category: 'Geral', is_public: false, is_official: true },
    ],
    game_rooms: [],
    questions: [
      { id: OTHER_QUESTION, quiz_id: OTHER_QUIZ, question_order: 1, ...question('Alheia') },
      { id: 'q-official-1', quiz_id: OFFICIAL_QUIZ, question_order: 1, ...question('Oficial') },
      ...[1, 2, 3].map((n) => ({ id: `q-public-${n}`, quiz_id: PUBLIC_QUIZ, question_order: n, ...question(`Pública ${n}`) })),
    ],
  };
  let nextId = 1;
  const from = (table) => {
    const filters = [];
    let op = 'select';
    let payload = null;
    let head = false;
    const match = (row) => filters.every(([column, value, kind]) =>
      kind === 'in' ? value.includes(row[column]) : kind === 'gte' ? row[column] >= value : row[column] === value);
    const run = () => {
      const rows = tables[table];
      if (op === 'insert') {
        const created = payload.map((row) => ({ id: `new-${nextId++}`, ...row }));
        rows.push(...created);
        return { data: created, error: null };
      }
      const hits = rows.filter(match);
      if (op === 'update') hits.forEach((row) => Object.assign(row, payload));
      if (op === 'delete') tables[table] = rows.filter((row) => !match(row));
      return head ? { data: null, count: hits.length, error: null } : { data: hits.map((row) => ({ ...row })), error: null };
    };
    const builder = {
      select(_columns, options) { head = Boolean(options?.head); return builder; },
      insert(rows) { op = 'insert'; payload = Array.isArray(rows) ? rows : [rows]; return builder; },
      update(patch) { op = 'update'; payload = patch; return builder; },
      delete() { op = 'delete'; return builder; },
      eq(column, value) { filters.push([column, value]); return builder; },
      in(column, values) { filters.push([column, values, 'in']); return builder; },
      gte(column, value) { filters.push([column, value, 'gte']); return builder; },
      order() { return builder; },
      maybeSingle: async () => { const { data, error } = run(); return { data: data?.[0] ?? null, error }; },
      single: async () => { const { data, error } = run(); return { data: data?.[0] ?? null, error }; },
      then: (resolve, reject) => Promise.resolve(run()).then(resolve, reject),
    };
    return builder;
  };
  return { from, tables };
}

async function setup({ userId = 'user-a', isOwner = false, maxQuizzes = 10, maxQuestionsPerQuiz = 2 } = {}) {
  const context = createContext({ console: { error: () => {} }, URL });
  const db = createDatabase();
  const stubs = {
    'next/server': { NextResponse: Response },
    '@/lib/serverPlan': {
      getRequesterWithPlan: async () => (userId
        ? { userId, isOwner, authorName: 'Autor sintético', plan: { label: 'Plano sintético', maxQuizzes, maxQuestionsPerQuiz } }
        : null),
      getServiceDatabase: () => db,
    },
  };
  const modules = {
    ...Object.fromEntries(Object.entries(stubs).map(([name, exports]) => [name, new SyntheticModule(Object.keys(exports), function () {
      for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
    }, { context })])),
    '@/lib/quizValidation': new SourceTextModule(validationSource, { context }),
  };
  const route = new SourceTextModule(routeSource, { context });
  await route.link((specifier) => {
    assert.ok(Object.hasOwn(modules, specifier), `Dependência inesperada: ${specifier}`);
    return modules[specifier];
  });
  await route.evaluate();
  const post = async (body) => {
    const response = await route.namespace.POST(new Request('http://fixture.invalid/api/quizzes', { method: 'POST', body: JSON.stringify(body) }));
    return { status: response.status, body: await response.json() };
  };
  const get = async (quizId) => {
    const response = await route.namespace.GET(new Request(`http://fixture.invalid/api/quizzes?quizId=${quizId}`));
    return { status: response.status, body: await response.json() };
  };
  return { post, get, db };
}

test('recusa quem não está autenticado', async () => {
  const { post } = await setup({ userId: null });
  assert.equal((await post({ action: 'create', title: 'X' })).status, 401);
});

test('cria o quiz em nome de quem chamou, privado e não oficial', async () => {
  const { post, db } = await setup();
  const result = await post({ action: 'create', title: '  Novo   quiz ', is_official: true, created_by: 'user-b' });
  assert.equal(result.status, 200);
  const saved = db.tables.quizzes.find((quiz) => quiz.id === result.body.quiz.id);
  assert.equal(saved.title, 'Novo quiz');
  assert.equal(saved.created_by, 'user-a');
  assert.equal(saved.is_official, false);
  assert.equal(saved.is_public, false);
});

test('respeita o limite de quizzes e de questões do plano', async () => {
  const quizLimit = await (await setup({ maxQuizzes: 1 })).post({ action: 'create', title: 'Outro' });
  assert.equal(quizLimit.status, 403);
  assert.equal(quizLimit.body.error, 'quiz_limit');

  const { post } = await setup({ maxQuestionsPerQuiz: 2 });
  const tooMany = await post({ action: 'create_with_questions', title: 'Grande', questions: [question(), question(), question()] });
  assert.equal(tooMany.body.error, 'question_limit');
  assert.equal((await post({ action: 'add_question', quizId: OWN_QUIZ, question: question() })).status, 200);
  assert.equal((await post({ action: 'add_question', quizId: OWN_QUIZ, question: question() })).status, 200);
  assert.equal((await post({ action: 'add_question', quizId: OWN_QUIZ, question: question() })).body.error, 'question_limit');
});

test('impede alterar quiz e questão de outra pessoa, mas o proprietário pode', async () => {
  const { post, db } = await setup();
  assert.equal((await post({ action: 'set_visibility', quizId: OTHER_QUIZ, isPublic: true })).status, 403);
  assert.equal((await post({ action: 'delete', quizId: OTHER_QUIZ })).status, 403);
  assert.equal((await post({ action: 'update_question', questionId: OTHER_QUESTION, question: question('Troca') })).status, 403);
  assert.equal((await post({ action: 'delete_question', questionId: OTHER_QUESTION })).status, 403);
  assert.ok(db.tables.quizzes.some((quiz) => quiz.id === OTHER_QUIZ));

  const owner = await setup({ userId: 'owner', isOwner: true });
  assert.equal((await owner.post({ action: 'set_visibility', quizId: OTHER_QUIZ, isPublic: true })).status, 200);
  assert.equal(owner.db.tables.quizzes.find((quiz) => quiz.id === OTHER_QUIZ).is_public, true);
});

test('clona só quizzes visíveis e corta as questões no limite do plano', async () => {
  const { post, db } = await setup({ maxQuestionsPerQuiz: 2 });
  assert.equal((await post({ action: 'clone', quizId: OTHER_QUIZ })).status, 403);
  const clone = await post({ action: 'clone', quizId: PUBLIC_QUIZ, title: 'Minha cópia' });
  assert.equal(clone.status, 200);
  assert.equal(clone.body.questions.length, 2);
  assert.equal(db.tables.quizzes.find((quiz) => quiz.id === clone.body.quiz.id).created_by, 'user-a');
});

test('rejeita questões malformadas e ações desconhecidas', async () => {
  const { post } = await setup();
  const bad = await post({ action: 'add_question', quizId: OWN_QUIZ, question: { question_text: '', options: [], correct_option: -1 } });
  assert.equal(bad.status, 400);
  assert.equal((await post({ action: 'drop_table' })).body.error, 'invalid_action');
  assert.equal((await post({ action: 'delete', quizId: 'nao-e-uuid' })).body.error, 'invalid_quiz');
});

test('gabarito do quiz oficial fica fechado durante a batalha da Arena, só para quem joga', async () => {
  const { get, db } = await setup({ userId: 'user-a' });
  assert.equal((await get(OFFICIAL_QUIZ)).status, 200);
  db.tables.game_rooms.push({ id: 1, quiz_id: OFFICIAL_QUIZ, is_arena: true, status: 'in_progress', created_at: new Date().toISOString() });
  const locked = await get(OFFICIAL_QUIZ);
  assert.equal(locked.status, 423);
  assert.equal(locked.body.error, 'quiz_in_arena');
  assert.equal(locked.body.questions, undefined);
  // O quiz público alheio continua liberado.
  assert.equal((await get(PUBLIC_QUIZ)).status, 200);
  // O proprietário da plataforma continua vendo.
  const owner = await setup({ userId: 'user-c', isOwner: true });
  owner.db.tables.game_rooms.push({ id: 1, quiz_id: OFFICIAL_QUIZ, is_arena: true, status: 'waiting', created_at: new Date().toISOString() });
  assert.equal((await owner.get(OFFICIAL_QUIZ)).status, 200);
});

test('batalha encerrada ou sala antiga esquecida não trava o gabarito', async () => {
  const { get, db } = await setup({ userId: 'user-a' });
  db.tables.game_rooms.push({ id: 1, quiz_id: OFFICIAL_QUIZ, is_arena: true, status: 'finished', created_at: new Date().toISOString() });
  db.tables.game_rooms.push({ id: 2, quiz_id: OFFICIAL_QUIZ, is_arena: true, status: 'in_progress', created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString() });
  assert.equal((await get(OFFICIAL_QUIZ)).status, 200);
});
