import { test } from "node:test";
import assert from "node:assert/strict";
import { currentArenaSlotStart, isArenaEntryOpen, arenaSeasonCode, advanceArenaRoom, arenaAnswerClosed, arenaQuizPool } from "../../src/lib/arenaEngine.js";

test("janela de pré-abertura aponta para a rodada oficial (Brasília)", () => {
  // 15:57 em Brasília = 18:57 UTC -> rodada das 16h (19:00 UTC)
  assert.equal(currentArenaSlotStart(new Date("2026-12-06T18:57:00Z")).toISOString(), "2026-12-06T19:00:00.000Z");
  assert.equal(currentArenaSlotStart(new Date("2026-12-06T19:01:00Z")).toISOString(), "2026-12-06T19:00:00.000Z");
  assert.equal(currentArenaSlotStart(new Date("2026-12-06T18:40:00Z")), null);
});

test("entrada fica aberta até o horário exato da rodada", () => {
  const room = { status: "waiting", created_at: "2026-12-06T18:55:00Z" };
  assert.equal(isArenaEntryOpen(room, new Date("2026-12-06T18:59:59Z")), true);
  assert.equal(isArenaEntryOpen(room, new Date("2026-12-06T19:00:00Z")), false);
  assert.equal(isArenaEntryOpen({ ...room, status: "in_progress" }, new Date("2026-12-06T18:58:00Z")), true);
});

test("temporada segue o mês de Brasília", () => {
  assert.equal(arenaSeasonCode(new Date("2026-12-01T02:30:00Z")), "2026-11");
  assert.equal(arenaSeasonCode(new Date("2026-12-01T03:30:00Z")), "2026-12");
});

test("sala avança a cada 70 s: 60 de resposta e 10 com a resposta certa", async () => {
  const updates = [];
  const fake = {
    from() {
      const q = {
        select: () => q, eq: () => q, in: () => q, order: () => q,
        update: (p) => { updates.push(p); return q; },
        then: (r) => r({ count: 10, data: [] }),
      };
      return q;
    },
  };
  const room = { id: 1, status: "waiting", created_at: "2026-12-06T18:55:00Z", current_question_index: 0, quiz_id: 9 };
  const next = await advanceArenaRoom(fake, room, new Date("2026-12-06T19:02:30Z"));
  assert.equal(next.status, "in_progress");
  // 150 s depois do início: questão 3 (índice 2), aberta aos 140 s.
  assert.equal(next.current_question_index, 2);
  assert.equal(next.question_started_at, "2026-12-06T19:02:20.000Z");
});

test("resposta certa só depois dos 60 s de resposta da questão", () => {
  const room = { question_started_at: "2026-12-06T19:02:20.000Z" };
  assert.equal(arenaAnswerClosed(room, new Date("2026-12-06T19:03:19.900Z")), false);
  assert.equal(arenaAnswerClosed(room, new Date("2026-12-06T19:03:20.000Z")), true);
  assert.equal(arenaAnswerClosed({}, new Date()), false);
});

// Banco falso: aplica os filtros eq e limit sobre a lista de quizzes.
function fakeQuizDb(rows) {
  const calls = [];
  return {
    calls,
    from() {
      const filters = [];
      let max = Infinity;
      const q = {
        select: () => q,
        eq: (col, val) => { filters.push([col, val]); return q; },
        limit: (n) => { max = n; return q; },
        then: (r) => {
          calls.push(filters);
          r({ data: rows.filter((row) => filters.every(([c, v]) => row[c] === v)).slice(0, max) });
        },
      };
      return q;
    },
  };
}

test("sorteio da batalha usa só quizzes oficiais elegíveis", async () => {
  const db = fakeQuizDb([
    { id: 1, title: "Geral", is_official: true, is_arena_eligible: true },
    { id: 2, title: "PRF · Física", is_official: true, is_arena_eligible: false },
    { id: 3, title: "Do professor", is_official: false, is_arena_eligible: true },
  ]);
  assert.deepEqual((await arenaQuizPool(db)).map((q) => q.id), [1]);
  assert.deepEqual(db.calls[0], [["is_official", true], ["is_arena_eligible", true]]);
});

test("sem oficial elegível, o sorteio cai para elegíveis quaisquer e nunca pega os da PRF", async () => {
  const db = fakeQuizDb([
    { id: 2, title: "PRF · Física", is_official: true, is_arena_eligible: false },
    { id: 3, title: "Do professor", is_official: false, is_arena_eligible: true },
  ]);
  assert.deepEqual((await arenaQuizPool(db)).map((q) => q.id), [3]);
  assert.deepEqual(await arenaQuizPool(fakeQuizDb([{ id: 2, is_official: true, is_arena_eligible: false }])), []);
});
