import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createContext, SourceTextModule, SyntheticModule } from "node:vm";

const source = await readFile(new URL("../../src/lib/pixCheckout.js", import.meta.url), "utf8");
const reference = "11111111-2222-4333-8444-555555555555";

async function load({ env = {}, fetch, rpc, from } = {}) {
  const context = createContext({ process: { env }, fetch, AbortSignal });
  const checkout = new SourceTextModule(source, { context });
  await checkout.link(() => new SyntheticModule(["createClient"], function () {
    this.setExport("createClient", () => ({ rpc, from }));
  }, { context }));
  await checkout.evaluate();
  return checkout.namespace;
}

test("a emissão usa o valor persistido e mantém a chave idempotente na repetição", async () => {
  const requests = [];
  const api = await load({
    env: { MERCADO_PAGO_ACCESS_TOKEN: "synthetic" },
    fetch: async (url, options) => {
      requests.push([url, options.headers["X-Idempotency-Key"], JSON.parse(options.body), options.headers["X-meli-session-id"]]);
      return { ok: true, json: async () => ({ id: "ORDTEST", external_reference: reference, total_amount: "1.00" }) };
    },
  });
  const charge = { reference, amount: "1.00", payer_email: "buyer@example.test" };
  await api.requestPixOrder(charge, "synthetic-device");
  await api.requestPixOrder(charge, "synthetic-device");
  assert.deepEqual(requests[0], requests[1]);
  assert.equal(requests[0][1], reference);
  assert.equal(requests[0][3], "synthetic-device");
  await api.requestPixOrder(charge);
  assert.equal(requests[2][3], undefined);
  assert.equal(requests[0][2].total_amount, "1.00");
  assert.deepEqual(requests[0][2].items, [{ title: "Educador Pro anual", quantity: 1, unit_price: "1.00" }]);
  assert.equal(requests[0][2].transactions.payments[0].amount, "1.00");
  for (const [plan_id, billing_cycle, title] of [
    ["student_pro", "monthly", "Aluno Pro mensal"],
    ["student_pro", "annual", "Aluno Pro anual"],
    ["creator_pro", "monthly", "Educador Pro mensal"],
  ]) {
    await api.requestPixOrder({ ...charge, plan_id, billing_cycle });
    assert.deepEqual(requests.at(-1)[2].items, [{ title, quantity: 1, unit_price: "1.00" }]);
  }
});

test("um 402 com ordem Pix terminal e sem valor pago é recuperado", async () => {
  const order = {
    id: "ORDSYNTHETIC", external_reference: reference, currency: "BRL",
    status: "failed", total_amount: "1.00", total_paid_amount: "0.00",
    transactions: { payments: [{
      amount: "1.00", status: "failed", status_detail: "processing_error",
      payment_method: { id: "pix", type: "bank_transfer" },
    }] },
  };
  let data = order;
  const api = await load({
    env: { MERCADO_PAGO_ACCESS_TOKEN: "synthetic" },
    fetch: async () => ({
      ok: false, status: 402,
      json: async () => ({ errors: [{ code: "failed" }], data }),
    }),
  });
  const charge = { reference, amount: "1.00", payer_email: "buyer@example.test" };
  assert.equal(await api.requestPixOrder(charge), order);
  for (const incompatible of [
    { external_reference: "other" }, { total_amount: "2.00" },
    { total_paid_amount: "1.00" }, { status: "action_required" },
  ]) {
    data = { ...order, ...incompatible };
    await assert.rejects(api.requestPixOrder(charge));
  }
  await assert.rejects(api.requestPixOrder({ ...charge, order_id: order.id }));
});

test("a confirmação só envia à RPC uma ordem Pix creditada com valores coerentes", async () => {
  const calls = [];
  const profiles = [];
  const api = await load({
    env: { NEXT_PUBLIC_SUPABASE_URL: "https://example.test", SUPABASE_SERVICE_ROLE_KEY: "synthetic" },
    from: (table) => {
      if (table === "pix_charges") return { select: () => ({ eq: () => ({ single: async () => ({ data: { clerk_id: "user_buyer", payer_name: "Buyer", payer_email: "buyer@example.test" } }) }) }) };
      assert.equal(table, "profiles");
      return { upsert: async (profile, options) => {
        profiles.push([JSON.parse(JSON.stringify(profile)), JSON.parse(JSON.stringify(options))]);
        return { error: null };
      } };
    },
    rpc: async (name, args) => {
      calls.push([name, args.p_amount]);
      return { data: calls.length === 1 ? "confirmed" : "already_confirmed" };
    },
  });
  const order = {
    id: "ORDTEST", external_reference: reference, country_code: "BRA",
    status: "processed", status_detail: "accredited", total_amount: "1.00", total_paid_amount: "1.00",
    transactions: { payments: [{
      id: "TESTPAYMENT", status: "processed", status_detail: "accredited",
      amount: "1.00", payment_method: { id: "pix", type: "bank_transfer" },
    }] },
  };
  assert.equal(await api.settlePixOrder({ ...order, total_paid_amount: "0.99" }), "amount_mismatch");
  assert.equal(await api.settlePixOrder({ ...order, status: "action_required" }), "ignored");
  assert.equal(await api.settlePixOrder(order), "confirmed");
  assert.equal(await api.settlePixOrder(order), "already_confirmed");
  assert.deepEqual(calls, [["confirm_pix_charge", "1.00"], ["confirm_pix_charge", "1.00"]]);
  assert.equal(profiles.length, 2);
  assert.deepEqual(profiles[0], [{ clerk_id: "user_buyer", name: "Buyer", email: "buyer@example.test", role: "participant" }, { onConflict: "clerk_id", ignoreDuplicates: true }]);
  assert.deepEqual(profiles[1], profiles[0]);
});

test("o cancelamento chama a rota de cancelamento e, em 409, devolve o estado atual da ordem", async () => {
  const requests = [];
  let cancelStatus = 200;
  const order = { id: "ORDTEST", external_reference: reference, total_amount: "1.00" };
  const api = await load({
    env: { MERCADO_PAGO_ACCESS_TOKEN: "synthetic" },
    fetch: async (url, options = {}) => {
      requests.push([url, options.method ?? "GET", options.headers?.["X-Idempotency-Key"]]);
      if (url.endsWith("/cancel")) {
        return { ok: cancelStatus === 200, status: cancelStatus, json: async () => ({ ...order, status: "canceled" }) };
      }
      return { ok: true, status: 200, json: async () => ({ ...order, status: "processed" }) };
    },
  });
  const charge = { reference, amount: "1.00", order_id: "ORDTEST" };
  assert.equal((await api.cancelPixOrder(charge)).status, "canceled");
  assert.deepEqual(requests[0], ["https://api.mercadopago.com/v1/orders/ORDTEST/cancel", "POST", `cancel-${reference}`]);
  cancelStatus = 409;
  assert.equal((await api.cancelPixOrder(charge)).status, "processed");
  assert.deepEqual(requests.slice(1).map(([url, method]) => [url, method]), [
    ["https://api.mercadopago.com/v1/orders/ORDTEST/cancel", "POST"],
    ["https://api.mercadopago.com/v1/orders/ORDTEST", "GET"],
  ]);
  cancelStatus = 500;
  await assert.rejects(api.cancelPixOrder(charge));
  await assert.rejects(api.cancelPixOrder({ reference, amount: "1.00" }));
});
