import { randomUUID } from "node:crypto";

const ordersUrl = "https://api.mercadopago.com/v1/orders";

async function main() {
  const token = process.env.MERCADO_PAGO_TEST_ACCESS_TOKEN?.trim();
  if (!token || process.argv[2] !== "--confirm-test-credential") {
    throw new Error("Configure o Access Token da aba Teste em MERCADO_PAGO_TEST_ACCESS_TOKEN e informe --confirm-test-credential.");
  }

  const reference = `pix-qa-${randomUUID()}`;
  const headers = { Authorization: `Bearer ${token}` };
  const createdResponse = await fetch(ordersUrl, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
    headers: {
      ...headers,
      "Content-Type": "application/json",
      "X-Idempotency-Key": reference,
    },
    body: JSON.stringify({
      type: "online",
      processing_mode: "automatic",
      external_reference: reference,
      total_amount: "50.00",
      payer: { email: "test_payer@example.com", first_name: "APRO" },
      transactions: {
        payments: [{ amount: "50.00", payment_method: { id: "pix", type: "bank_transfer" } }],
      },
    }),
  });
  if (!createdResponse.ok) throw new Error(`Criação recusada (HTTP ${createdResponse.status}).`);

  const created = await createdResponse.json();
  const pix = created.transactions?.payments?.[0]?.payment_method;
  if (!created.id || created.external_reference !== reference || pix?.id !== "pix" || !pix.qr_code) {
    throw new Error("A ordem retornada não contém a referência esperada e um código Pix.");
  }
  console.log(`Ordem de teste ${created.id} criada. Código Pix recebido. Imagem: ${pix.qr_code_base64 ? "recebida" : "não retornada"}.`);
  console.log(`Referência externa de QA: ${reference}`);

  const lookupResponse = await fetch(`${ordersUrl}/${encodeURIComponent(created.id)}`, {
    headers,
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  if (!lookupResponse.ok) throw new Error(`Consulta recusada (HTTP ${lookupResponse.status}).`);

  const order = await lookupResponse.json();
  if (order.id !== created.id || order.external_reference !== reference || Number(order.total_amount) !== 50) {
    throw new Error("A consulta retornou uma ordem diferente da esperada.");
  }
  console.log(`Consulta confirmada. Estado atual: ${order.status} (${order.status_detail ?? "sem detalhe"}).`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
