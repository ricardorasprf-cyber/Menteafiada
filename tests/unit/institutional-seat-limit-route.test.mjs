import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createContext, SourceTextModule, SyntheticModule } from "node:vm";

const routeSource = await readFile(new URL("../../src/app/api/admin/institutional/seats/route.js", import.meta.url), "utf8");

class FakeResponse {
  constructor(body, status) { this.body = body; this.status = status; }
  static json(body, init) { return new FakeResponse(body, init?.status ?? 200); }
}

const owner = { id: "user_owner", publicMetadata: { role: "owner" } };

// Carrega a rota com o Clerk e o banco simulados. `rpc` devolve { data, error } da RPC.
async function load(user, rpc = async () => ({ data: { status: "updated", limit: 6, previous: 5 }, error: null })) {
  const calls = [];
  const context = createContext({ console: { error() {} }, Response: FakeResponse, Number, Object });
  const clerk = new SyntheticModule(["currentUser"], function () {
    this.setExport("currentUser", async () => user);
  }, { context });
  const payments = new SyntheticModule(["getPaymentsDatabase"], function () {
    this.setExport("getPaymentsDatabase", () => ({
      rpc: async (name, args) => { calls.push([name, args]); return rpc(name, args); },
    }));
  }, { context });
  const route = new SourceTextModule(routeSource, { context });
  await route.link((specifier) => specifier === "@/lib/pixCheckout" ? payments : clerk);
  await route.evaluate();
  return { route: route.namespace, calls };
}

const request = (body) => ({ json: async () => body });
const plain = (value) => JSON.parse(JSON.stringify(value));

test("proprietário amplia o limite com o ID da sessão, não o do corpo", async () => {
  const { route, calls } = await load(owner);
  const response = await route.POST(request({ organizationId: "12", newLimit: 6, ownerId: "user_outro" }));
  assert.equal(response.status, 200);
  assert.deepEqual(plain(response.body), { status: "updated", limit: 6, previous: 5 });
  assert.deepEqual(plain(calls), [["set_institutional_seat_limit", { p_organization_id: "12", p_owner: "user_owner", p_new_limit: 6 }]]);
});

test("repetir o mesmo limite responde 200 com unchanged", async () => {
  const { route } = await load(owner, async () => ({ data: { status: "unchanged", limit: 6, previous: 6 }, error: null }));
  const response = await route.POST(request({ organizationId: "12", newLimit: 6 }));
  assert.equal(response.status, 200);
  assert.deepEqual(plain(response.body), { status: "unchanged", limit: 6, previous: 6 });
});

test("sem sessão ou sem papel de proprietário no Clerk: 403 sem chamar o banco", async () => {
  for (const user of [null, { id: "user_m", publicMetadata: { role: "manager" } }, { id: "user_x", publicMetadata: {} }]) {
    const { route, calls } = await load(user);
    const response = await route.POST(request({ organizationId: "12", newLimit: 6 }));
    assert.equal(response.status, 403);
    assert.deepEqual(plain(response.body), { error: "forbidden" });
    assert.equal(calls.length, 0);
  }
});

test("papel no banco diferente do Clerk: forbidden da RPC vira 403", async () => {
  const { route, calls } = await load(owner, async () => ({ data: { status: "forbidden" }, error: null }));
  const response = await route.POST(request({ organizationId: "12", newLimit: 6 }));
  assert.equal(response.status, 403);
  assert.deepEqual(plain(response.body), { error: "forbidden" });
  assert.equal(calls.length, 1);
});

test("corpo inválido responde 400 sem chamar o banco", async () => {
  const bodies = [null, {}, { organizationId: 12, newLimit: 6 }, { organizationId: "0", newLimit: 6 },
    { organizationId: "abc", newLimit: 6 }, { organizationId: "12", newLimit: 4 }, { organizationId: "12", newLimit: 101 },
    { organizationId: "12", newLimit: 6.5 }, { organizationId: "12", newLimit: "6" }];
  for (const body of bodies) {
    const { route, calls } = await load(owner);
    const response = await route.POST(request(body));
    assert.equal(response.status, 400, JSON.stringify(body));
    assert.equal(calls.length, 0);
  }
});

test("diminuir, escola inexistente e inválido no banco mapeiam para 409, 404 e 400", async () => {
  const cases = [
    [{ status: "decrease_not_allowed", limit: 8 }, 409, { error: "decrease_not_allowed", limit: 8 }],
    [{ status: "not_found" }, 404, { error: "not_found" }],
    [{ status: "invalid" }, 400, { error: "invalid" }],
  ];
  for (const [data, code, body] of cases) {
    const { route } = await load(owner, async () => ({ data, error: null }));
    const response = await route.POST(request({ organizationId: "12", newLimit: 6 }));
    assert.equal(response.status, code);
    assert.deepEqual(plain(response.body), body);
  }
});

test("falha do banco ou resposta inesperada responde 503", async () => {
  for (const rpc of [
    async () => ({ data: null, error: { message: "boom" } }),
    async () => ({ data: { status: "toString" }, error: null }),
    async () => ({ data: null, error: null }),
  ]) {
    const { route } = await load(owner, rpc);
    const response = await route.POST(request({ organizationId: "12", newLimit: 6 }));
    assert.equal(response.status, 503);
    assert.deepEqual(plain(response.body), { error: "unavailable" });
  }
});
