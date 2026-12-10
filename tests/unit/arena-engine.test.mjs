import { test } from "node:test";
import assert from "node:assert/strict";
import { currentArenaSlotStart, isArenaEntryOpen, arenaSeasonCode, advanceArenaRoom, arenaAnswerClosed } from "../../src/lib/arenaEngine.js";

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
