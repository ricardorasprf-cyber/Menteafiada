// Verificação automática do Pix enquanto o QR Code está na tela.
// A cada 3 s a página lê a cobrança no banco (o aviso do Mercado Pago marca o pagamento ali);
// a cada 15 s, e no botão "Verificar pagamento", o servidor consulta o Mercado Pago direto.

export const PIX_POLL_INTERVAL_MS = 3000;
export const PIX_GATEWAY_EVERY = 5;
export const PIX_POLL_MAX_MS = 30 * 60 * 1000;
export const PIX_ORDER_ID = /^ORD[A-Z0-9]{1,77}$/i;

// Situação de uma cobrança da própria conta, a partir da linha de pix_charges.
export function pixChargeStatus(row) {
  if (!row) return null;
  if (row.access_until) return { status: "paid", accessUntil: row.access_until };
  return { status: row.pending ? "pending" : "closed" };
}

// O que fazer na consulta de número `tick` (1, 2, 3...), `elapsedMs` depois de o QR aparecer.
export function pixPollStep(tick, elapsedMs) {
  if (elapsedMs >= PIX_POLL_MAX_MS) return "stop";
  return tick % PIX_GATEWAY_EVERY === 0 ? "gateway" : "database";
}
