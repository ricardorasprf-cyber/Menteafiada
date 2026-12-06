import { test } from "node:test";
import assert from "node:assert/strict";
import { addOneMonth, awardArenaChampions } from "../../src/lib/arenaEngine.js";

test("um mês de prêmio respeita o fim do mês", () => {
  assert.equal(addOneMonth(new Date("2026-12-07T10:00:00Z")).toISOString(), "2027-01-07T10:00:00.000Z");
  assert.equal(addOneMonth(new Date("2027-01-31T10:00:00Z")).toISOString(), "2027-02-28T10:00:00.000Z");
});

// Banco falso mínimo: responde por tabela e registra inserções.
function fakeDb({ seasons, rewards = [], ranking }) {
  const inserts = [];
  const db = {
    inserts,
    from(table) {
      const filters = {};
      const q = {
        select: () => q, order: () => q, limit: () => q, gt: () => q,
        lt: () => q,
        eq: (col, val) => { filters[col] = val; return q; },
        insert: (row) => { inserts.push({ table, row }); rewards.push(row); return Promise.resolve({ error: null }); },
        upsert: (row) => { inserts.push({ table, row }); return Promise.resolve({ error: null }); },
        maybeSingle: () => {
          if (table === "arena_rewards" && filters.season_code)
            return Promise.resolve({ data: rewards.find((r) => r.season_code === filters.season_code) || null });
          if (table === "arena_rewards") return Promise.resolve({ data: null });
          if (table === "arena_monthly_rankings") return Promise.resolve({ data: ranking[filters.season_code] || null });
          return Promise.resolve({ data: null });
        },
        then: (r) => r({ data: table === "arena_seasons" ? seasons : [], error: null }),
      };
      return q;
    },
  };
  return db;
}

test("premia o campeão de cada temporada encerrada uma única vez", async () => {
  const db = fakeDb({
    seasons: [{ season_code: "2026-11" }],
    ranking: { "2026-11": { clerk_id: "user_a", player_name: "A", monthly_score: 5400 } },
  });
  const now = new Date("2026-12-07T12:00:00Z");
  const first = await awardArenaChampions(db, now);
  assert.deepEqual(first, [{ season: "2026-11", clerk_id: "user_a" }]);
  const reward = db.inserts.find((i) => i.table === "arena_rewards").row;
  assert.equal(reward.access_until, "2027-01-07T12:00:00.000Z");
  assert.ok(db.inserts.some((i) => i.table === "user_badges" && i.row.badge_id === "arena_champion"));

  const second = await awardArenaChampions(db, now);
  assert.deepEqual(second, []);
});

test("temporada sem pontuação não gera prêmio", async () => {
  const db = fakeDb({ seasons: [{ season_code: "2026-10" }], ranking: {} });
  assert.deepEqual(await awardArenaChampions(db, new Date("2026-12-07T12:00:00Z")), []);
});
