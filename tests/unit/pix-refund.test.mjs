import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createContext, SourceTextModule, SyntheticModule } from "node:vm";

const source = await readFile(new URL("../../src/lib/pixCheckout.js", import.meta.url), "utf8");
const reference = "11111111-2222-4333-8444-555555555555";
const env = { NEXT_PUBLIC_SUPABASE_URL: "https://synthetic.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "synthetic" };

async function load(rpc) {
  const context = createContext({ process: { env }, AbortSignal });
  const checkout = new SourceTextModule(source, { context });
  await checkout.link(() => new SyntheticModule(["createClient"], function () {
    this.setExport("createClient", () => ({ rpc, from: () => { throw new Error("sem consulta direta"); } }));
  }, { context }));
  await checkout.evaluate();
  return checkout.namespace;
}

const order = (status, paymentStatus, detail) => ({
  id: "ORDSYNTHETIC", external_reference: reference, currency_id: "BRL",
  status, status_detail: detail ?? status, total_amount: "1.00", total_paid_amount: "1.00",
  transactions: { payments: [{
    id: "PAYSYNTHETIC", amount: "1.00", status: paymentStatus, status_detail: detail ?? paymentStatus,
    payment_method: { id: "pix", type: "bank_transfer" },
  }] },
});

test("estorno total e contestação chamam a RPC de estorno com a referência e o pagamento", async () => {
  for (const [status, paymentStatus] of [["refunded", "refunded"], ["processed", "charged_back"], ["charged_back", "charged_back"]]) {
    const calls = [];
    const api = await load(async (name, params) => { calls.push([name, { ...params }]); return { data: "refunded", error: null }; });
    assert.equal(await api.settlePixOrder(order(status, paymentStatus)), "refunded");
    assert.deepEqual(JSON.parse(JSON.stringify(calls)), [["refund_pix_charge", {
      p_reference: reference, p_order_id: "ORDSYNTHETIC", p_payment_id: "PAYSYNTHETIC",
    }]]);
  }
});

test("estorno parcial fica para conferência manual e não altera o banco", async () => {
  const api = await load(async () => { throw new Error("não deveria chamar a RPC"); });
  assert.equal(await api.settlePixOrder(order("processed", "processed", "partially_refunded")), "partial_refund");
});

test("estorno sem referência válida ou de outro meio é ignorado", async () => {
  const api = await load(async () => { throw new Error("não deveria chamar a RPC"); });
  assert.equal(await api.settlePixOrder({ ...order("refunded", "refunded"), external_reference: "x" }), "ignored");
  const card = order("refunded", "refunded");
  card.transactions.payments[0].payment_method = { id: "visa", type: "credit_card" };
  assert.equal(await api.settlePixOrder(card), "ignored");
});

test("erro da RPC de estorno é propagado para o webhook pedir reenvio", async () => {
  const api = await load(async () => ({ data: null, error: new Error("function does not exist") }));
  await assert.rejects(api.settlePixOrder(order("refunded", "refunded")));
});
