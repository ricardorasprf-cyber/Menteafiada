import assert from "node:assert/strict";
import test from "node:test";
import { nextArenaBattle, rankingPosition } from "../../src/lib/playerHub.js";

// Horários em UTC: 14h de Brasília = 17h UTC.
test("próxima batalha no mesmo dia", () => {
  assert.equal(nextArenaBattle(new Date("2026-12-07T15:00:00Z")).toISOString(), "2026-12-07T17:00:00.000Z");
  assert.equal(nextArenaBattle(new Date("2026-12-07T17:30:00Z")).toISOString(), "2026-12-07T19:00:00.000Z");
});

test("rodada recém-iniciada ainda conta", () => {
  assert.equal(nextArenaBattle(new Date("2026-12-07T17:00:30Z")).toISOString(), "2026-12-07T17:00:00.000Z");
});

test("depois das 20h de Brasília vai para as 14h do dia seguinte", () => {
  assert.equal(nextArenaBattle(new Date("2026-12-07T23:30:00Z")).toISOString(), "2026-12-08T17:00:00.000Z");
  // 01h UTC do dia 8 ainda é dia 7 em Brasília (22h).
  assert.equal(nextArenaBattle(new Date("2026-12-08T01:00:00Z")).toISOString(), "2026-12-08T17:00:00.000Z");
});

test("virada de mês", () => {
  assert.equal(nextArenaBattle(new Date("2026-12-31T23:59:00Z")).toISOString(), "2027-01-01T17:00:00.000Z");
});

test("posição no ranking", () => {
  assert.equal(rankingPosition(120, 0), 1);
  assert.equal(rankingPosition(120, 24), 25);
  assert.equal(rankingPosition(0, 3), null);
  assert.equal(rankingPosition(50, null), null);
});
