import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createContext, SourceTextModule, SyntheticModule } from "node:vm";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");
const [libSource, profileSource, adminSource] = await Promise.all([
  read("src/lib/profileServer.js"),
  read("src/app/api/profile/route.js"),
  read("src/app/api/admin/profiles/route.js"),
]);

// Banco simulado que registra as operações em `profiles`.
function fakeDatabase(rows) {
  const calls = [];
  const from = (table) => {
    const state = { table, filters: [], op: "select" };
    const builder = {
      select() { return builder; },
      order() { return builder; },
      eq(column, value) { state.filters.push([column, value]); return builder; },
      update(values) { state.op = "update"; state.values = values; return builder; },
      range() { calls.push(state); return Promise.resolve({ data: rows, error: null }); },
      maybeSingle() {
        calls.push(state);
        const match = rows.find((row) => state.filters.every(([c, v]) => row[c] === v));
        return Promise.resolve({ data: match ? (state.op === "update" ? { id: match.id } : match) : null, error: null });
      },
      then(resolve) { calls.push(state); return Promise.resolve({ error: null }).then(resolve); },
    };
    return builder;
  };
  return { calls, client: { from } };
}

async function load(source, { env, user, userId, db }) {
  const context = createContext({ process: { env }, Response, Request, URL });
  const lib = new SourceTextModule(libSource, { context });
  await lib.link(() => new SyntheticModule(["createClient"], function () {
    this.setExport("createClient", () => db.client);
  }, { context }));
  const clerk = new SyntheticModule(["auth", "currentUser"], function () {
    this.setExport("auth", async () => ({ userId }));
    this.setExport("currentUser", async () => user);
  }, { context });
  const route = new SourceTextModule(source, { context });
  await route.link((specifier) => specifier === "@/lib/profileServer" ? lib : clerk);
  await route.evaluate();
  return route.namespace;
}

const env = { NEXT_PUBLIC_SUPABASE_URL: "https://synthetic.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "synthetic" };
const patch = (body) => new Request("http://localhost/api", { method: "PATCH", body: JSON.stringify(body) });

test("preferências aceitam só chaves conhecidas e datas inválidas são recusadas", async () => {
  const context = createContext({ process: { env } });
  const libModule = new SourceTextModule(libSource, { context });
  await libModule.link(() => new SyntheticModule(["createClient"], function () { this.setExport("createClient", () => ({})); }, { context }));
  await libModule.evaluate();
  const lib = libModule.namespace;
  assert.deepEqual({ ...lib.sanitizePreferences({ music: false, theme: "dark", role: "owner", sfx: "x" }) },
    { music: false, theme: "dark" });
  assert.deepEqual({ ...lib.sanitizePreferences({ theme: "legacy" }) }, {});
  assert.equal(lib.sanitizePreferences(null), null);
  assert.equal(lib.isValidBirthdate("2010-02-28"), true);
  for (const value of ["2010-02-30", "1850-01-01", "3000-01-01", "10/02/2010", 20100228]) {
    assert.equal(lib.isValidBirthdate(value), false, String(value));
  }
});

test("a rota do perfil exige sessão e grava só as preferências da própria conta", async () => {
  const db = fakeDatabase([{ id: 1, clerk_id: "user_a", role: "participant", game_preferences: { music: true, read_aloud: true } }]);
  const anonymous = await load(profileSource, { env, userId: null, db });
  assert.equal((await anonymous.GET()).status, 401);
  assert.equal((await anonymous.PATCH(patch({ game_preferences: {} }))).status, 401);

  const api = await load(profileSource, { env, userId: "user_a", db });
  assert.deepEqual(await (await api.GET()).json(), { role: "participant", game_preferences: { music: true, read_aloud: true } });
  assert.equal((await api.PATCH(patch({ game_preferences: "x" }))).status, 400);
  const response = await api.PATCH(patch({ game_preferences: { music: false, role: "owner" } }));
  assert.equal(response.status, 200);
  const update = db.calls.find((call) => call.op === "update");
  assert.deepEqual(JSON.parse(JSON.stringify(update.filters)), [["clerk_id", "user_a"]]);
  assert.deepEqual(JSON.parse(JSON.stringify(update.values)), { game_preferences: { music: false, read_aloud: true } });
});

test("a administração de perfis é exclusiva do proprietário e valida o papel", async () => {
  const db = fakeDatabase([{ id: 7, clerk_id: "user_b", role: "participant" }]);
  for (const user of [null, { publicMetadata: { role: "manager" } }]) {
    const api = await load(adminSource, { env, user, db });
    assert.equal((await api.GET()).status, 403);
    assert.equal((await api.PATCH(patch({ id: 7, role: "owner" }))).status, 403);
  }
  assert.equal(db.calls.length, 0);

  const owner = await load(adminSource, { env, user: { publicMetadata: { role: "owner" } }, db });
  assert.equal((await owner.GET()).status, 200);
  assert.equal((await owner.PATCH(patch({ id: 7, role: "superuser" }))).status, 400);
  assert.equal((await owner.PATCH(patch({ id: "7", role: "owner" }))).status, 400);
  assert.equal((await owner.PATCH(patch({ id: 99, role: "student_pro" }))).status, 404);
  assert.equal((await owner.PATCH(patch({ id: 7, role: "student_pro" }))).status, 200);
});
