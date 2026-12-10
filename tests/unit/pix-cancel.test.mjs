import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createContext, SourceTextModule, SyntheticModule } from "node:vm";

const routeSource = await readFile(new URL("../../src/app/api/payments/pix/route.js", import.meta.url), "utf8");
const pixStatusSource = await readFile(new URL("../../src/lib/pixStatus.js", import.meta.url), "utf8");
const reference = "11111111-2222-4333-8444-555555555555";

function createDatabase(charges) {
  const updates = [];
  const from = (table) => {
    assert.equal(table, "pix_charges");
    const filters = [];
    let patch = null;
    const matches = (row) => filters.every(([kind, column, value]) => kind === "is" ? (row[column] ?? null) === value : row[column] === value);
    const builder = {
      select() { return builder; },
      update(values) { patch = values; return builder; },
      eq(column, value) { filters.push(["eq", column, value]); return builder; },
      is(column, value) { filters.push(["is", column, value]); return builder; },
      maybeSingle: async () => ({ data: charges.find(matches) ?? null, error: null }),
      then(resolve, reject) {
        const hits = charges.filter(matches);
        if (patch) { for (const row of hits) Object.assign(row, patch); updates.push(JSON.parse(JSON.stringify(patch))); }
        return Promise.resolve({ data: hits, error: null }).then(resolve, reject);
      },
    };
    return builder;
  };
  return { from, updates };
}

async function setup({ userId = "user_a", charges = [], enabled = true, created, cancel, settle = "confirmed" } = {}) {
  const context = createContext({ console, URL, Response });
  const db = createDatabase(charges);
  const calls = [];
  const synthetic = (exports) => new SyntheticModule(Object.keys(exports), function () {
    for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
  }, { context });
  const modules = {
    "@clerk/nextjs/server": synthetic({ currentUser: async () => (userId ? { id: userId } : null) }),
    "@/lib/arenaEngine": synthetic({ getArenaRewardAccess: async () => null }),
    // Teste de 15 dias (src/lib/trials.js): sem teste ativo nesta suíte.
    "@/lib/trials": synthetic({ getTrialAccess: async () => null }),
    "@/lib/pixStatus": new SourceTextModule(pixStatusSource, { context }),
    "@/lib/schoolName": synthetic({ normalizeSchoolName: (typed, owner) => typed || "Escola de " + owner }),
    "@/lib/pixCheckout": synthetic({
      acceptPendingInstitutionalInvitations: async () => false,
      getPaymentsDatabase: () => db,
      getInstitutionalEducatorAccess: async () => null,
      getPixEntitlement: async () => null,
      getPixAccess: async () => "2027-12-06T00:00:00.000Z",
      isInstitutionalPixEnabled: () => false,
      isPixCheckoutEnabled: () => enabled,
      isPixSimulationEnabled: () => false,
      requestPixOrder: async (charge) => { calls.push(["request", charge.order_id ?? null]); return created; },
      cancelPixOrder: async (charge) => { calls.push(["cancel", charge.order_id]); return cancel; },
      settlePixOrder: async (order) => { calls.push(["settle", order.id]); return settle; },
    }),
  };
  const route = new SourceTextModule(routeSource, { context });
  await route.link((specifier) => {
    assert.ok(Object.hasOwn(modules, specifier), `Dependência inesperada: ${specifier}`);
    return modules[specifier];
  });
  await route.evaluate();
  const del = async () => {
    const response = await route.namespace.DELETE();
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  };
  const status = async (orderId) => {
    const response = await route.namespace.GET(new Request(`http://fixture.invalid/api/payments/pix?orderId=${orderId}`));
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  };
  return { del, status, db, calls, charges };
}

const pending = (extra = {}) => ({ reference, clerk_id: "user_a", pending: true, access_until: null, order_id: "ORDA1", amount: "29.90", plan_id: "manager", billing_cycle: "annual", ...extra });

test("exige checkout ativo e login", async () => {
  assert.equal((await (await setup({ enabled: false })).del()).status, 404);
  assert.equal((await (await setup({ userId: null })).del()).status, 401);
});

test("sem Pix pendente não chama o Mercado Pago", async () => {
  const { del, calls } = await setup({ charges: [pending({ clerk_id: "user_b" })] });
  assert.deepEqual((await del()).body, { status: "none" });
  assert.deepEqual(calls, []);
});

test("cancela a ordem pendente e libera a cobrança só da própria conta", async () => {
  const other = pending({ reference: "99999999-2222-4333-8444-555555555555", clerk_id: "user_b", order_id: "ORDB1" });
  const { del, calls, charges } = await setup({ charges: [other, pending()], cancel: { id: "ORDA1", status: "canceled" } });
  assert.deepEqual((await del()).body, { status: "canceled" });
  assert.deepEqual(calls, [["cancel", "ORDA1"]]);
  assert.equal(charges[1].pending, false);
  assert.equal(charges[0].pending, true);
});

test("se o Pix já foi pago, confirma o plano em vez de cancelar", async () => {
  const { del, calls, charges } = await setup({ charges: [pending()], cancel: { id: "ORDA1", status: "processed" } });
  assert.deepEqual((await del()).body, { status: "paid", accessUntil: "2027-12-06T00:00:00.000Z", planId: "institutional", billingCycle: "annual" });
  assert.deepEqual(calls, [["cancel", "ORDA1"], ["settle", "ORDA1"]]);
  assert.equal(charges[0].pending, true, "a liberação fica a cargo da confirmação");
  const invalid = await setup({ charges: [pending()], cancel: { id: "ORDA1", status: "processed" }, settle: "amount_mismatch" });
  assert.equal((await invalid.del()).status, 503);
});

test("ordem ainda em processamento não é encerrada", async () => {
  const { del, charges } = await setup({ charges: [pending()], cancel: { id: "ORDA1", status: "processing" } });
  assert.deepEqual(await del(), { status: 409, body: { reason: "not_cancelable" } });
  assert.equal(charges[0].pending, true);
});

test("cobrança sem ordem vinculada recupera a ordem idempotente, vincula e cancela", async () => {
  const { del, calls, charges } = await setup({
    charges: [pending({ order_id: null })],
    created: { id: "ORDNEW", status: "action_required" },
    cancel: { id: "ORDNEW", status: "canceled" },
  });
  assert.deepEqual((await del()).body, { status: "canceled" });
  assert.deepEqual(calls, [["request", null], ["cancel", "ORDNEW"]]);
  assert.equal(charges[0].order_id, "ORDNEW");
  assert.equal(charges[0].pending, false);

  const failed = await setup({ charges: [pending({ order_id: null })], created: { id: "ORDF", status: "failed" } });
  assert.deepEqual((await failed.del()).body, { status: "canceled" });
  assert.deepEqual(failed.calls, [["request", null]]);
});

test("tela do QR Code: consulta leve lê só a cobrança da própria conta, sem chamar o Mercado Pago", async () => {
  const other = pending({ reference: "99999999-2222-4333-8444-555555555555", clerk_id: "user_b", order_id: "ORDB1", access_until: "2027-01-01T00:00:00.000Z" });
  const { status, calls, charges } = await setup({ charges: [other, pending()] });
  assert.deepEqual((await status("ORDA1")).body, { status: "pending" });
  charges[1].access_until = "2027-12-06T00:00:00.000Z";
  assert.deepEqual((await status("ORDA1")).body, { status: "paid", accessUntil: "2027-12-06T00:00:00.000Z" });
  assert.equal((await status("ORDB1")).status, 404, "cobrança de outra conta");
  assert.equal((await status("nao-e-ordem")).status, 400);
  assert.deepEqual(calls, []);
  const closed = await setup({ charges: [pending({ pending: false })] });
  assert.deepEqual((await closed.status("ORDA1")).body, { status: "closed" });
  assert.equal((await (await setup({ userId: null })).status("ORDA1")).status, 401);
});
