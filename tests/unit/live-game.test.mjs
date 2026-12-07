import assert from 'node:assert/strict';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createContext, SourceTextModule, SyntheticModule } from 'node:vm';

const [routeSource, gradingSource] = await Promise.all([
  readFile(new URL('../../src/app/api/game/live/route.js', import.meta.url), 'utf8'),
  readFile(new URL('../../src/lib/liveGrading.js', import.meta.url), 'utf8'),
]);

const SESSION = '00000000-0000-4000-8000-00000000c001';
const OTHER_SESSION = '00000000-0000-4000-8000-00000000c002';
const QUIZ = '00000000-0000-4000-8000-00000000a001';
const GUEST = '00000000-0000-4000-8000-00000000d001';
const OTHER_PLAYER = '00000000-0000-4000-8000-00000000d002';
const ACCOUNT_PLAYER = '00000000-0000-4000-8000-00000000d003';
const SERVICE_KEY = 'synthetic-service';
const tokenOf = (playerId) => createHmac('sha256', SERVICE_KEY).update(`live-player:${playerId}`).digest('hex');

function createDatabase() {
  const tables = {
    quizzes: [{ id: QUIZ }],
    questions: [
      { quiz_id: QUIZ, question_order: 1, options: ['A', 'B', 'C'], correct_option: 1, time_seconds: 20 },
      { quiz_id: QUIZ, question_order: 2, options: { type: 'true_false', correctIndex: 0 }, correct_option: 0, time_seconds: 10 },
      { quiz_id: QUIZ, question_order: 3, options: { type: 'sequence_order', correctOrder: ['um', 'dois'] }, correct_option: 0, time_seconds: 30 },
    ],
    game_sessions: [
      { id: SESSION, pin: '123456', host_id: 'host-a', quiz_id: QUIZ, status: 'EM_ANDAMENTO', current_question_index: 0, time_state: 'RODANDO' },
      { id: OTHER_SESSION, pin: '654321', host_id: 'host-b', quiz_id: QUIZ, status: 'AGUARDANDO', current_question_index: 0 },
    ],
    game_players: [
      { id: GUEST, session_id: SESSION, player_name: 'Convidado', clerk_id: null, score: 0, correct_answers: 0 },
      { id: OTHER_PLAYER, session_id: OTHER_SESSION, player_name: 'Outro', clerk_id: null, score: 0, correct_answers: 0 },
      { id: ACCOUNT_PLAYER, session_id: SESSION, player_name: 'Com Conta', clerk_id: 'user-x', score: 0, correct_answers: 0 },
    ],
    player_answers: [],
    system_settings: [],
  };
  let nextId = 1;
  const rpcCalls = [];
  const from = (table) => {
    const filters = [];
    let op = 'select';
    let payload = null;
    let range = null;
    const match = (row) => filters.every((f) => f(row));
    const run = () => {
      if (op === 'upsert') {
        for (const row of payload) {
          const current = tables[table].find((r) => r.key === row.key);
          if (current) Object.assign(current, row); else tables[table].push({ ...row });
        }
        return { data: null, error: null };
      }
      if (op === 'insert') {
        const rows = payload.map((row) => ({ id: `00000000-0000-4000-8000-${String(nextId++).padStart(12, '0')}`, ...row }));
        if (table === 'player_answers' && rows.some((r) => tables.player_answers.some((a) =>
          a.session_id === r.session_id && a.player_id === r.player_id && a.question_index === r.question_index))) {
          return { data: null, error: { code: '23505', message: 'duplicate' } };
        }
        tables[table].push(...rows);
        return { data: rows, error: null };
      }
      let hits = tables[table].filter(match);
      if (op === 'update') hits.forEach((row) => Object.assign(row, payload));
      if (op === 'delete') tables[table] = tables[table].filter((row) => !match(row));
      if (table === 'questions') hits = [...hits].sort((a, b) => a.question_order - b.question_order);
      if (range) hits = hits.slice(range[0], range[1] + 1);
      if (countOnly) return { data: null, count: hits.length, error: null };
      return { data: hits.map((row) => ({ ...row })), error: null };
    };
    let countOnly = false;
    const builder = {
      select(_columns, options) { if (op === 'select' && options?.head && options?.count) countOnly = true; return builder; },
      upsert(rows) { op = 'upsert'; payload = Array.isArray(rows) ? rows : [rows]; return builder; },
      insert(rows) { op = 'insert'; payload = Array.isArray(rows) ? rows : [rows]; return builder; },
      update(patch) { op = 'update'; payload = patch; return builder; },
      delete() { op = 'delete'; return builder; },
      eq(column, value) { filters.push((row) => row[column] === value); return builder; },
      in(column, values) { filters.push((row) => values.includes(row[column])); return builder; },
      ilike(column, pattern) { filters.push((row) => String(row[column]).toLowerCase() === pattern.replace(/\\(.)/g, '$1').toLowerCase()); return builder; },
      order() { return builder; },
      limit() { return builder; },
      range(a, b) { range = [a, b]; return builder; },
      maybeSingle: async () => { const { data, error } = run(); return { data: data?.[0] ?? null, error }; },
      single: async () => { const { data, error } = run(); return { data: data?.[0] ?? null, error }; },
      then: (resolve, reject) => Promise.resolve(run()).then(resolve, reject),
    };
    return builder;
  };
  const rpc = async (name, args) => { rpcCalls.push({ name, args }); return { data: 3, error: null }; };
  return { from, rpc, tables, rpcCalls };
}

async function setup({ userId = null, role = '', plan = { label: 'Pago', maxLiveRooms: Infinity } } = {}) {
  const context = createContext({ console: { error: () => {}, warn: () => {} }, process: { env: { SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY } }, Buffer });
  const db = createDatabase();
  const stubs = {
    'node:crypto': { createHmac, timingSafeEqual },
    'next/server': { NextResponse: Response },
    '@clerk/nextjs/server': {
      auth: async () => ({ userId }),
      currentUser: async () => (userId ? { id: userId, publicMetadata: { role } } : null),
    },
    '@/lib/serverPlan': {
      getServiceDatabase: () => db,
      getRequesterWithPlan: async () => (userId ? { userId, isOwner: role === 'owner' || role === 'admin', plan } : null),
    },
  };
  const modules = {
    ...Object.fromEntries(Object.entries(stubs).map(([name, exports]) => [name, new SyntheticModule(Object.keys(exports), function () {
      for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
    }, { context })])),
    '@/lib/liveGrading': new SourceTextModule(gradingSource, { context }),
  };
  const route = new SourceTextModule(routeSource, { context });
  await route.link((specifier) => {
    assert.ok(Object.hasOwn(modules, specifier), `Dependência inesperada: ${specifier}`);
    return modules[specifier];
  });
  await route.evaluate();
  const post = async (body, token) => {
    const response = await route.namespace.POST(new Request('http://fixture.invalid/api/game/live', {
      method: 'POST',
      headers: token ? { 'x-live-player-token': token } : {},
      body: JSON.stringify(body),
    }));
    return { status: response.status, body: await response.json() };
  };
  return { post, db };
}

test('corrige cada tipo de pergunta como a tela do jogador', async () => {
  const context = createContext({});
  const grading = new SourceTextModule(gradingSource, { context });
  await grading.link(() => { throw new Error('sem dependências'); });
  await grading.evaluate();
  const { gradeAnswer, livePoints } = grading.namespace;
  assert.equal(gradeAnswer({ options: ['a', 'b'], correct_option: 1 }, { option: 1 }).isCorrect, true);
  assert.equal(gradeAnswer({ options: ['a', 'b'], correct_option: 1 }, { option: 0 }).isCorrect, false);
  assert.equal(gradeAnswer({ options: '{"type":"true_false","correctIndex":1}', correct_option: 0 }, { option: 1 }).isCorrect, true);
  assert.equal(gradeAnswer({ options: { type: 'fill_blanks', correctSequence: ['Sol', 'Lua'] } }, { sequence: [' sol', 'LUA'] }).isCorrect, true);
  assert.equal(gradeAnswer({ options: { type: 'sequence_order', correctOrder: ['a', 'b'] } }, { sequence: ['b', 'a'] }).selectedOption, -1);
  assert.equal(gradeAnswer({ options: ['a'] }, { option: 'x' }), null);
  assert.equal(gradeAnswer({ options: { type: 'fill_blanks' } }, { option: 0 }), null);
  assert.equal(livePoints(true, 8, 10), 700);
  assert.equal(livePoints(true, 999, 10), 750);
  assert.equal(livePoints(false, 10, 10), 0);
});

test('a entrada devolve credencial e o apelido de uma conta não pode ser tomado', async () => {
  const { post, db } = await setup();
  const joined = await post({ action: 'join', sessionId: SESSION, playerName: 'Nova Pessoa' });
  assert.equal(joined.status, 200);
  assert.equal(joined.body.token, tokenOf(joined.body.player.id));
  assert.ok(db.tables.game_players.some((p) => p.player_name === 'Nova Pessoa' && p.clerk_id === null));

  const again = await post({ action: 'join', sessionId: SESSION, playerName: 'Outro nome', playerId: joined.body.player.id }, joined.body.token);
  assert.equal(again.body.player.id, joined.body.player.id);

  assert.equal((await post({ action: 'join', sessionId: SESSION, playerName: 'com conta' })).body.error, 'name_taken');
  assert.equal((await post({ action: 'join', sessionId: SESSION, playerName: '' })).status, 400);
  db.tables.game_sessions[0].status = 'FINALIZADO';
  assert.equal((await post({ action: 'join', sessionId: SESSION, playerName: 'Tarde' })).body.error, 'finished');
});

test('a resposta é corrigida e pontuada no servidor, uma vez por questão', async () => {
  const { post, db } = await setup();
  assert.equal((await post({ action: 'answer', playerId: GUEST, questionIndex: 0, option: 1, timeLeft: 10 })).status, 401);
  assert.equal((await post({ action: 'answer', playerId: GUEST, questionIndex: 0, option: 1, timeLeft: 10 }, tokenOf(OTHER_PLAYER))).status, 401);

  const right = await post({ action: 'answer', playerId: GUEST, questionIndex: 0, option: 1, timeLeft: 500, isCorrect: true, scoreGained: 99999 }, tokenOf(GUEST));
  assert.deepEqual(right.body, { isCorrect: true, scoreGained: 500 + 20 * 25, score: 1000 });
  assert.equal(db.tables.player_answers[0].score_gained, 1000);

  const repeat = await post({ action: 'answer', playerId: GUEST, questionIndex: 0, option: 1, timeLeft: 20 }, tokenOf(GUEST));
  assert.equal(repeat.body.error, 'already_answered');
  assert.equal(db.tables.game_players.find((p) => p.id === GUEST).score, 1000);

  assert.equal((await post({ action: 'answer', playerId: GUEST, questionIndex: 1, option: 0, timeLeft: 5 }, tokenOf(GUEST))).body.error, 'question_closed');
  db.tables.game_sessions[0].current_question_index = 2;
  const wrong = await post({ action: 'answer', playerId: GUEST, questionIndex: 2, sequence: ['dois', 'um'], timeLeft: 5 }, tokenOf(GUEST));
  assert.deepEqual(wrong.body, { isCorrect: false, scoreGained: 0, score: 1000 });
});

test('só o apresentador da sala controla a partida e remove jogadores dela', async () => {
  assert.equal((await (await setup()).post({ action: 'update_session', sessionId: SESSION, patch: { time_state: 'PAUSADO' } })).status, 401);

  const intruder = await setup({ userId: 'host-b' });
  assert.equal((await intruder.post({ action: 'update_session', sessionId: SESSION, patch: { time_state: 'PAUSADO' } })).status, 403);
  assert.equal((await intruder.post({ action: 'kick_players', sessionId: SESSION, playerIds: [GUEST] })).status, 403);

  const { post, db } = await setup({ userId: 'host-a' });
  assert.equal((await post({ action: 'update_session', sessionId: SESSION, patch: { status: 'APAGADO' } })).status, 400);
  assert.equal((await post({ action: 'update_session', sessionId: SESSION, patch: { host_id: 'host-a', quiz_id: null } })).status, 400);
  const updated = await post({ action: 'update_session', sessionId: SESSION, patch: { current_question_index: 1, time_left: 10, time_state: 'PAUSADO' } });
  assert.equal(updated.body.session.current_question_index, 1);

  const kicked = await post({ action: 'kick_players', sessionId: SESSION, playerIds: [GUEST, OTHER_PLAYER] });
  assert.deepEqual(kicked.body.removed, [GUEST]);
  assert.ok(db.tables.game_players.some((p) => p.id === OTHER_PLAYER));

  const created = await post({ action: 'create_session', quizId: QUIZ, isPublic: true, timeLeft: 20 });
  assert.equal(created.body.session.host_id, 'host-a');
  assert.match(created.body.session.pin, /^\d{6}$/);
  assert.equal(created.body.session.status, 'AGUARDANDO');
});

test('as ações de sala do painel exigem o proprietário da plataforma', async () => {
  const host = await setup({ userId: 'host-a' });
  assert.equal((await host.post({ action: 'admin_purge', days: 7 })).status, 403);
  assert.equal((await host.post({ action: 'admin_retention', enabled: true, days: 7 })).status, 403);
  assert.equal((await host.post({ action: 'admin_delete_session', sessionId: OTHER_SESSION })).status, 403);

  const { post, db } = await setup({ userId: 'owner-1', role: 'owner' });
  assert.deepEqual((await post({ action: 'admin_purge', days: 7 })).body, { count: 3 });
  assert.deepEqual(JSON.parse(JSON.stringify(db.rpcCalls)), [{ name: 'purge_legacy_sessions', args: { days_old: 7 } }]);
  assert.equal((await post({ action: 'admin_retention', enabled: 'sim', days: 7 })).status, 400);
  assert.equal((await post({ action: 'admin_retention', enabled: false, days: 0 })).status, 400);
  assert.equal((await post({ action: 'admin_retention', enabled: false, days: 30 })).status, 200);
  assert.deepEqual(JSON.parse(JSON.stringify(db.tables.system_settings[0].value)), { enabled: false, days: 30 });
  assert.equal((await post({ action: 'admin_close_session', sessionId: SESSION })).status, 200);
  assert.equal(db.tables.game_sessions.find((s) => s.id === SESSION).status, 'FINALIZADO');
  assert.equal((await post({ action: 'admin_delete_session', sessionId: OTHER_SESSION })).status, 200);
  assert.ok(!db.tables.game_sessions.some((s) => s.id === OTHER_SESSION));
});

test('Explorador cria até 3 salas no total; plano pago e dono sem limite', async () => {
  const free = { label: 'Explorador (Grátis)', maxLiveRooms: 3 };
  const { post, db } = await setup({ userId: 'host-free', plan: free });
  let quota = await post({ action: 'room_quota' });
  assert.deepEqual([quota.status, quota.body.used, quota.body.max, quota.body.reached], [200, 0, 3, false]);
  for (let i = 0; i < 3; i += 1) {
    const created = await post({ action: 'create_session', quizId: QUIZ });
    assert.equal(created.status, 200, `sala ${i + 1}`);
  }
  quota = await post({ action: 'room_quota' });
  assert.deepEqual([quota.body.used, quota.body.reached], [3, true]);
  const blocked = await post({ action: 'create_session', quizId: QUIZ });
  assert.deepEqual([blocked.status, blocked.body.error, blocked.body.max, blocked.body.used], [403, 'room_limit', 3, 3]);
  assert.equal(db.tables.game_sessions.filter((s) => s.host_id === 'host-free').length, 3);
  // Outra conta grátis tem a própria contagem.
  const other = await setup({ userId: 'host-free-2', plan: free });
  assert.equal((await other.post({ action: 'create_session', quizId: QUIZ })).status, 200);

  const paid = await setup({ userId: 'host-paid' });
  assert.deepEqual((await paid.post({ action: 'room_quota' })).body, { used: null, max: null, reached: false });
  for (let i = 0; i < 4; i += 1) assert.equal((await paid.post({ action: 'create_session', quizId: QUIZ })).status, 200);

  const owner = await setup({ userId: 'host-owner', role: 'owner', plan: free });
  for (let i = 0; i < 4; i += 1) assert.equal((await owner.post({ action: 'create_session', quizId: QUIZ })).status, 200);
});

test('falha na consulta do plano não bloqueia a criação de sala', async () => {
  const { post, db } = await setup({ userId: 'host-instavel', plan: { label: 'Explorador (Grátis)', maxLiveRooms: 3, lookupFailed: true } });
  for (let i = 0; i < 4; i += 1) assert.equal((await post({ action: 'create_session', quizId: QUIZ })).status, 200);
  assert.equal(db.tables.game_sessions.filter((s) => s.host_id === 'host-instavel').length, 4);
});

test('pedidos simultâneos não passam do limite de salas', async () => {
  const { post, db } = await setup({ userId: 'host-pressa', plan: { label: 'Explorador (Grátis)', maxLiveRooms: 3 } });
  db.tables.game_sessions.push({ id: 'x1', host_id: 'host-pressa' }, { id: 'x2', host_id: 'host-pressa' });
  const results = await Promise.all(Array.from({ length: 5 }, () => post({ action: 'create_session', quizId: QUIZ })));
  assert.ok(results.some((r) => r.status === 403 && r.body.error === 'room_limit'));
  assert.ok(db.tables.game_sessions.filter((s) => s.host_id === 'host-pressa').length <= 3);
});
