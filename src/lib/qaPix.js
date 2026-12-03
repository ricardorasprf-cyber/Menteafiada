import { createClient } from "@supabase/supabase-js";

export function isQaPixEnabled() {
  return process.env.VERCEL_ENV !== "production" &&
    process.env.MERCADO_PAGO_PIX_SETTLEMENT_QA_ENABLED === "1";
}

export function getQaPixDatabase() {
  const ref = process.env.E2E_SUPABASE_REF;
  const key = process.env.QA_PIX_SUPABASE_SERVICE_ROLE_KEY;
  if (!isQaPixEnabled() || !key || !/^[a-z0-9]{20}$/.test(ref ?? "") ||
      ref === "icstsnwdxvkcftiqhhai") return null;
  return createClient(`https://${ref}.supabase.co`, key);
}

export async function getQaPixAccess(userId) {
  const database = getQaPixDatabase();
  if (!database) throw new Error("Banco de QA Pix indisponível.");

  const { data, error } = await database.from("qa_pix_charges")
    .select("access_until")
    .eq("clerk_id", userId)
    .gt("access_until", new Date().toISOString())
    .order("access_until", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Falha ao consultar acesso Pix.");
  return data?.access_until ?? null;
}

export async function settleQaPixOrder(order) {
  const payments = order.transactions?.payments;
  if (order.status !== "processed" || order.status_detail !== "accredited" ||
      !Array.isArray(payments) || payments.length !== 1) return "ignored";

  const [payment] = payments;
  if (payment.status !== "processed" || payment.status_detail !== "accredited" ||
      payment.payment_method?.id !== "pix" || payment.payment_method?.type !== "bank_transfer" ||
      (order.currency_id ? order.currency_id !== "BRL" : order.country_code !== "BRA") ||
      !order.external_reference || !payment.id) return "ignored";

  const paid = String(payment.paid_amount ?? order.total_paid_amount ?? "");
  const amount = /^(\d{1,8})\.(\d{2})$/.exec(paid);
  if (!amount) return "amount_mismatch";
  const cents = Number(amount[1]) * 100 + Number(amount[2]);
  if (cents <= 0 || cents > 2_147_483_647 ||
      Number(order.total_amount) !== cents / 100 ||
      Number(payment.amount) !== cents / 100 ||
      (order.total_paid_amount != null && Number(order.total_paid_amount) !== cents / 100)) {
    return "amount_mismatch";
  }

  const database = getQaPixDatabase();
  if (!database) throw new Error("Banco de QA Pix indisponível.");
  const { data, error } = await database.rpc("confirm_qa_pix_charge", {
    p_reference: order.external_reference,
    p_order_id: order.id,
    p_payment_id: payment.id,
    p_amount_cents: cents,
  });
  if (error) throw new Error("Falha ao confirmar cobrança Pix.");
  return data;
}
