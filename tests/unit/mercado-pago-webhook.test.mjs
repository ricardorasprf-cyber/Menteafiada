import assert from "node:assert/strict";
import { createHmac, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createContext, SourceTextModule, SyntheticModule } from "node:vm";

const source = await readFile(new URL("../../src/app/api/webhooks/mercado-pago/route.js", import.meta.url), "utf8");
const orderId = "ORDTST0123456789";
const requestId = "synthetic-request";
const timestamp = "1795622400";
const secret = "synthetic-webhook-secret";
const endpoint = `https://qa.example.test/api/webhooks/mercado-pago?type=order&data.id=${orderId}`;

function notification({
  url = endpoint,
  signature = createHmac("sha256", secret)
    .update(`id:${orderId};request-id:${requestId};ts:${timestamp};`)
    .digest("hex"),
} = {}) {
  return new Request(url, {
    method: "POST",
    headers: { "x-signature": `ts=${timestamp},v1=${signature}`, "x-request-id": requestId },
    body: JSON.stringify({ data: { id: "ORDUNSIGNED", status: "processed" } }),
  });
}

async function loadRoute({ env = {}, provider } = {}) {
  const calls = [];
  const warnings = [];
  const context = createContext({
    URL, Response, Buffer, AbortSignal,
    console: { warn: (...args) => warnings.push(args) },
    process: { env: {
      MERCADO_PAGO_WEBHOOK_QA_ENABLED: "1",
      MERCADO_PAGO_TEST_WEBHOOK_SECRET: secret,
      MERCADO_PAGO_TEST_ACCESS_TOKEN: "synthetic-test-token",
      VERCEL_ENV: "preview",
      ...env,
    } },
    fetch: async (url, options) => {
      calls.push({ url, options });
      return provider?.() ?? Response.json({ id: orderId, status: "action_required", status_detail: "waiting_transfer" });
    },
  });
  const route = new SourceTextModule(source, {
    context,
    importModuleDynamically: async (specifier) => {
      assert.equal(specifier, "@/lib/pixCheckout");
      const settlement = new SyntheticModule(["settlePixOrder"], function () {
        this.setExport("settlePixOrder", async (order) => {
          assert.equal(order.id, orderId);
          return "ignored";
        });
      }, { context });
      await settlement.link(() => {});
      await settlement.evaluate();
      return settlement;
    },
  });
  await route.link((specifier) => {
    assert.equal(specifier, "node:crypto");
    return new SyntheticModule(["createHmac", "timingSafeEqual"], function () {
      this.setExport("createHmac", createHmac);
      this.setExport("timingSafeEqual", timingSafeEqual);
    }, { context });
  });
  await route.evaluate();
  return { post: route.namespace.POST, calls, warnings };
}

test("classifica rejeições em produção sem registrar valores da requisição", async () => {
  const { post, calls, warnings } = await loadRoute({ env: {
    VERCEL_ENV: "production",
    MERCADO_PAGO_PIX_ENABLED: "1",
    MERCADO_PAGO_WEBHOOK_SECRET: secret,
    MERCADO_PAGO_ACCESS_TOKEN: "synthetic-production-token",
  } });
  const missingHeader = notification();
  missingHeader.headers.delete("x-request-id");
  for (const request of [
    missingHeader,
    notification({ signature: "invalid" }),
    notification({ signature: "0".repeat(64) }),
  ]) {
    const response = await post(request);
    assert.equal(response.status, 401);
    assert.equal(await response.text(), "");
  }
  assert.deepEqual(warnings, ["missing_header", "invalid_format", "signature_mismatch"]
    .map((reason) => ["[mercado-pago-webhook] notification rejected", reason]));
  assert.equal(calls.length, 0);
});

test("aceita IDs de order assinados em minusculas e consulta o ID original", async () => {
  const { post, calls } = await loadRoute({ env: {
    VERCEL_ENV: "production",
    MERCADO_PAGO_PIX_ENABLED: "1",
    MERCADO_PAGO_WEBHOOK_SECRET: secret,
    MERCADO_PAGO_ACCESS_TOKEN: "synthetic-production-token",
  } });
  const canonicalSignature = createHmac("sha256", secret)
    .update(`id:${orderId.toLowerCase()};request-id:${requestId};ts:${timestamp};`)
    .digest("hex");

  for (const request of [notification({ signature: canonicalSignature }), notification()]) {
    assert.equal((await post(request)).status, 200);
  }
  assert.equal((await post(notification({ signature: canonicalSignature, url: endpoint.replace(orderId, "ORDOTHER") }))).status, 401);
  assert.deepEqual(calls.map(({ url }) => url), Array(2).fill(`https://api.mercadopago.com/v1/orders/${orderId}`));
});
