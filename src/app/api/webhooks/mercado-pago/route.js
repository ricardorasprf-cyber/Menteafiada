import { createHmac, timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";

function signatureFailure(request, orderId, secret) {
  const signature = request.headers.get("x-signature");
  const requestId = request.headers.get("x-request-id");
  if (!signature || !requestId) return "missing_header";
  const parts = new Map(signature.split(",").map((part) => part.trim().split("=")));
  const timestamp = parts.get("ts");
  const digest = parts.get("v1");

  if (!/^\d{10,13}$/.test(timestamp ?? "") || !/^[a-f0-9]{64}$/i.test(digest ?? "")) {
    return "invalid_format";
  }

  const received = Buffer.from(digest, "hex");
  // Order IDs can be signed in lowercase while the API still returns the original ID.
  const matches = [orderId.toLowerCase(), orderId].some((signedId) => {
    const manifest = `id:${signedId};request-id:${requestId};ts:${timestamp};`;
    const expected = createHmac("sha256", secret).update(manifest).digest();
    return timingSafeEqual(expected, received);
  });
  return matches ? null : "signature_mismatch";
}

export async function POST(request) {
  if (process.env.VERCEL_ENV !== "production" || process.env.MERCADO_PAGO_PIX_ENABLED !== "1") {
    return new Response(null, { status: 404 });
  }
  const secret = process.env.MERCADO_PAGO_WEBHOOK_SECRET?.trim();
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim();
  if (!secret || !token) return new Response(null, { status: 503 });

  const { searchParams } = new URL(request.url);
  const orderIds = searchParams.getAll("data.id");
  const [orderId] = orderIds;
  if (searchParams.get("type") !== "order" || orderIds.length !== 1 || !/^ORD[A-Z0-9]{1,77}$/i.test(orderId ?? "")) {
    return new Response(null, { status: 400 });
  }
  const reason = signatureFailure(request, orderId, secret);
  if (reason) {
    console.warn("[mercado-pago-webhook] notification rejected", reason);
    return new Response(null, { status: 401 });
  }

  try {
    const response = await fetch(`https://api.mercadopago.com/v1/orders/${encodeURIComponent(orderId)}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return new Response(null, { status: 502 });

    const order = await response.json();
    if (order.id !== orderId || typeof order.status !== "string") {
      return new Response(null, { status: 502 });
    }

    const { settlePixOrder } = await import("@/lib/pixCheckout");
    const settlement = await settlePixOrder(order);
    if (settlement === "unknown_charge") return new Response(null, { status: 503 });
    if (!["confirmed", "already_confirmed", "ignored", "refunded", "already_refunded"].includes(settlement)) {
      // Resultado que exige conferência manual (valor divergente, estorno parcial etc.).
      console.warn("[mercado-pago-webhook] settlement requires review", settlement, orderId, order.status);
    }

    return Response.json({
      mode: "production",
      status: order.status,
      statusDetail: order.status_detail ?? null,
      settlement,
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
