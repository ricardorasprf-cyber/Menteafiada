import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createContext, SourceTextModule, SyntheticModule } from 'node:vm';

const source = await readFile(new URL('../../src/app/api/game/route.js', import.meta.url), 'utf8');
const pin = '123456';
const joinKey = '00000000-0000-0000-0000-000000000001';
const roomId = '00000000-0000-0000-0000-000000000002';
const playerId = '00000000-0000-0000-0000-000000000003';
const questionId = '00000000-0000-0000-0000-000000000004';

async function createRoute({ userId, result, serviceKey = 'synthetic-service' } = {}) {
  const calls = [];
  const context = createContext({
    URL,
    process: { env: { NEXT_PUBLIC_SUPABASE_URL: 'https://example.invalid', SUPABASE_SERVICE_ROLE_KEY: serviceKey } },
  });
  const dependencies = {
    'node:crypto': { createHash, createHmac },
    'next/server': { NextResponse: Response },
    '@clerk/nextjs/server': { auth: async () => ({ userId }) },
    '@supabase/supabase-js': { createClient: () => ({
      rpc: async (operation, args) => {
        calls.push({ operation, args });
        return { data: result || { player: { id: playerId } } };
      },
    }) },
  };
  const route = new SourceTextModule(source, { context });
  await route.link((specifier) => {
    const exports = dependencies[specifier];
    return new SyntheticModule(Object.keys(exports), function () {
      for (const [name, value] of Object.entries(exports)) this.setExport(name, value);
    }, { context });
  });
  await route.evaluate();

  const endpoint = 'http://fixture.invalid/api/game';
  const post = (body, token) => route.namespace.POST(new Request(endpoint, {
    method: 'POST',
    headers: token ? { 'x-arena-guest-token': token } : {},
    body: JSON.stringify(body),
  }));
  const get = (params, token) => route.namespace.GET(new Request(`${endpoint}?${new URLSearchParams(params)}`, {
    headers: token ? { 'x-arena-guest-token': token } : {},
  }));
  return { post, get, calls };
}

test('emite a mesma credencial ao repetir uma entrada e envia somente seu hash ao banco', async () => {
  const { post, calls } = await createRoute();
  const join = { action: 'join', pin, joinKey, playerName: 'Convidado de QA' };
  const first = await post(join);
  const second = await post(join);
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('cache-control'), 'no-store');
  const { guestToken } = await first.json();
  assert.match(guestToken, /^[a-f0-9]{64}$/);
  assert.equal((await second.json()).guestToken, guestToken);
  assert.equal(calls[0].operation, 'join_arena_room');
  assert.equal(calls[0].args.p_guest_hash, createHash('sha256').update(guestToken).digest('hex'));
  assert.equal(calls[1].args.p_guest_hash, calls[0].args.p_guest_hash);
  const anotherRoom = await post({ ...join, pin: '654321' });
  assert.notEqual((await anotherRoom.json()).guestToken, guestToken);
});

test('usa a identidade Clerk e ignora acerto, pontos e identidade enviados pelo cliente', async () => {
  const { post, calls } = await createRoute({ userId: 'clerk-synthetic' });
  const response = await post({
    roomId, playerId, questionId, selectedOption: 1,
    isCorrect: true, pointsEarned: 999, userId: 'outro',
  });
  assert.equal(response.status, 200);
  assert.equal(calls[0].operation, 'record_arena_answer');
  assert.equal(calls[0].args.p_clerk_id, 'clerk-synthetic');
  assert.equal(calls[0].args.p_selected, 1);
  assert.equal(calls[0].args.p_guest_hash, null);
  assert.equal(Object.hasOwn(calls[0].args, 'p_is_correct'), false);
  assert.equal(Object.hasOwn(calls[0].args, 'p_points_earned'), false);
});

test('exige credencial para consultar ou gravar resposta sem login', async () => {
  const { get, post, calls } = await createRoute();
  const params = { roomId, playerId, questionId };
  assert.equal((await get(params)).status, 403);
  assert.equal((await post({ ...params, selectedOption: 0 }, 'inválido')).status, 403);
  assert.equal(calls.length, 0);
});

test('propaga rejeição da credencial sem expor um retorno de sucesso', async () => {
  const { get, calls } = await createRoute({ result: { status: 403, error: 'Participação não autorizada.' } });
  const response = await get({ roomId, playerId, questionId }, 'a'.repeat(64));
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, 'Participação não autorizada.');
  assert.equal(calls[0].args.p_room_id, roomId);
  assert.equal(calls[0].args.p_selected, null);
});
