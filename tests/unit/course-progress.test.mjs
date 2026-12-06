import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createContext, SourceTextModule, SyntheticModule } from 'node:vm';

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), 'utf8');
const [routeSource, accessSource, demoSource] = await Promise.all([
  read('src/app/api/courses/progress/route.js'),
  read('src/lib/courseAccess.js'),
  read('src/lib/demoCourses.js'),
]);

const PRO_COURSE = '00000000-0000-4000-8000-00000000e001';
const DRAFT_COURSE = '00000000-0000-4000-8000-00000000e002';
const FREE_COURSE = '00000000-0000-4000-8000-00000000e003';

function createDatabase() {
  const tables = {
    courses: [
      { id: PRO_COURSE, is_pro: true, is_published: true },
      { id: DRAFT_COURSE, is_pro: false, is_published: false },
      { id: FREE_COURSE, is_pro: false, is_published: true },
    ],
    course_lessons: [
      { id: 'l1', course_id: PRO_COURSE, title: 'Aula 1', is_free_preview: false, lesson_order: 1 },
      { id: 'l2', course_id: PRO_COURSE, title: 'Aula 2', is_free_preview: false, lesson_order: 2 },
      { id: 'l3', course_id: PRO_COURSE, title: 'Aula 3', is_free_preview: true, lesson_order: 3 },
      { id: 'f1', course_id: FREE_COURSE, title: 'Livre', is_free_preview: false, lesson_order: 1 },
    ],
    course_enrollments: [],
    lesson_completions: [],
  };
  const from = (table) => {
    const filters = [];
    let op = 'select';
    let payload = null;
    let conflict = [];
    const run = () => {
      if (op === 'upsert') {
        for (const row of payload) {
          const exists = tables[table].some((r) => conflict.every((c) => r[c] === row[c]));
          if (!exists) tables[table].push({ ...row });
        }
        return { data: null, error: null };
      }
      const hits = tables[table].filter((row) => filters.every(([c, v]) => row[c] === v));
      return { data: hits.map((row) => ({ ...row })).sort((a, b) => (a.lesson_order || 0) - (b.lesson_order || 0)), error: null };
    };
    const builder = {
      select() { return builder; },
      upsert(rows, options) { op = 'upsert'; payload = Array.isArray(rows) ? rows : [rows]; conflict = options.onConflict.split(','); assert.equal(options.ignoreDuplicates, true); return builder; },
      eq(column, value) { filters.push([column, value]); return builder; },
      order() { return builder; },
      maybeSingle: async () => { const { data, error } = run(); return { data: data?.[0] ?? null, error }; },
      then: (resolve, reject) => Promise.resolve(run()).then(resolve, reject),
    };
    return builder;
  };
  return { from, tables };
}

async function setup({ userId = 'aluno-1', metadata = {}, hasProCoursesAccess = false } = {}) {
  const context = createContext({ console: { error: () => {} } });
  const db = createDatabase();
  const synthetic = (exports) => new SyntheticModule(Object.keys(exports), function () {
    for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
  }, { context });
  const modules = {
    'next/server': synthetic({ NextResponse: Response }),
    '@/lib/serverPlan': synthetic({
      getRequesterWithPlan: async () => (userId ? { userId, user: { id: userId, publicMetadata: metadata }, plan: { hasProCoursesAccess } } : null),
      getServiceDatabase: () => db,
    }),
    '@/lib/courseAccess': new SourceTextModule(accessSource, { context }),
    '@/lib/demoCourses': new SourceTextModule(demoSource, { context }),
  };
  const route = new SourceTextModule(routeSource, { context });
  await route.link((specifier) => {
    assert.ok(Object.hasOwn(modules, specifier), `Dependência inesperada: ${specifier}`);
    return modules[specifier];
  });
  await route.evaluate();
  const post = async (body) => {
    const response = await route.namespace.POST(new Request('http://fixture.invalid/api/courses/progress', { method: 'POST', body: JSON.stringify(body) }));
    return { status: response.status, body: await response.json() };
  };
  return { post, db };
}

test('exige login', async () => {
  assert.equal((await (await setup({ userId: null })).post({ action: 'enroll', courseId: 'mat-fundamental' })).status, 401);
});

test('matricula em curso livre e bloqueia curso Pro sem acesso ou não publicado', async () => {
  const { post, db } = await setup();
  assert.equal((await post({ action: 'enroll', courseId: 'mat-fundamental', user_clerk_id: 'outra-pessoa' })).status, 200);
  assert.deepEqual(JSON.parse(JSON.stringify(db.tables.course_enrollments)), [{ user_clerk_id: 'aluno-1', course_id: 'mat-fundamental' }]);
  assert.equal((await post({ action: 'enroll', courseId: 'mat-fundamental' })).status, 200);
  assert.equal(db.tables.course_enrollments.length, 1);
  assert.equal((await post({ action: 'enroll', courseId: 'redacao-dissertativa' })).body.error, 'pro_required');
  assert.equal((await post({ action: 'enroll', courseId: PRO_COURSE })).body.error, 'pro_required');
  assert.equal((await post({ action: 'enroll', courseId: DRAFT_COURSE })).status, 404);
  assert.equal((await post({ action: 'enroll', courseId: 'inventado' })).status, 404);
});

test('o acesso Pro vem do plano ou do publicMetadata, nunca do pedido', async () => {
  assert.equal((await (await setup({ hasProCoursesAccess: true })).post({ action: 'enroll', courseId: PRO_COURSE })).status, 200);
  assert.equal((await (await setup({ metadata: { role: 'creator_pro' } })).post({ action: 'enroll', courseId: PRO_COURSE })).status, 200);
  assert.equal((await (await setup({ metadata: { plan_tier: 'institutional' } })).post({ action: 'enroll', courseId: PRO_COURSE })).status, 200);
  assert.equal((await (await setup()).post({ action: 'enroll', courseId: PRO_COURSE, proAccess: true })).status, 403);
});

test('conclui aulas respeitando a primeira aula e a prévia gratuita do curso Pro', async () => {
  const { post, db } = await setup();
  assert.equal((await post({ action: 'complete_lesson', courseId: PRO_COURSE, lessonId: 'l1' })).status, 200);
  assert.equal((await post({ action: 'complete_lesson', courseId: PRO_COURSE, lessonId: 'l2' })).body.error, 'pro_required');
  assert.equal((await post({ action: 'complete_lesson', courseId: PRO_COURSE, lessonId: 'l3' })).status, 200);
  assert.equal((await post({ action: 'complete_lesson', courseId: PRO_COURSE, lessonId: 'f1' })).body.error, 'lesson_not_found');
  assert.equal((await post({ action: 'complete_lesson', courseId: PRO_COURSE, lessonId: 'l1' })).status, 200);
  assert.deepEqual(db.tables.lesson_completions.map((c) => `${c.course_id}/${c.lesson_id}/${c.lesson_title}`), [`${PRO_COURSE}/l1/Aula 1`, `${PRO_COURSE}/l3/Aula 3`]);

  const pro = await setup({ hasProCoursesAccess: true });
  assert.equal((await pro.post({ action: 'complete_lesson', courseId: PRO_COURSE, lessonId: 'l2' })).status, 200);
});

test('curso demonstrativo avança uma aula por vez até o total', async () => {
  const { post, db } = await setup();
  for (let n = 1; n <= 5; n += 1) {
    assert.equal((await post({ action: 'complete_demo_lesson', courseId: 'ciencias-natureza' })).body.completed, `ciencias-natureza-aula-${n}`);
  }
  assert.equal(db.tables.lesson_completions.filter((c) => c.course_id === 'ciencias-natureza').length, 5);
  assert.equal((await post({ action: 'complete_demo_lesson', courseId: 'ebook-produtividade' })).body.error, 'pro_required');

  // Dois cliques antes de a tela recarregar pedem a mesma aula: só a primeira é gravada.
  const first = await post({ action: 'complete_demo_lesson', courseId: 'mat-fundamental', expectedLesson: 1 });
  const second = await post({ action: 'complete_demo_lesson', courseId: 'mat-fundamental', expectedLesson: 1 });
  assert.equal(first.body.completed, 'mat-fundamental-aula-1');
  assert.equal(second.body.stale, true);
  assert.equal(db.tables.lesson_completions.filter((c) => c.course_id === 'mat-fundamental').length, 1);

  const pro = await setup({ hasProCoursesAccess: true });
  for (let n = 1; n <= 5; n += 1) await pro.post({ action: 'complete_demo_lesson', courseId: 'ebook-produtividade' });
  const done = await pro.post({ action: 'complete_demo_lesson', courseId: 'ebook-produtividade' });
  assert.equal(done.body.finished, true);
  assert.equal(pro.db.tables.lesson_completions.length, 5);
});
