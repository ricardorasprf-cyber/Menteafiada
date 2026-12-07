import { createClient } from "@supabase/supabase-js";

const ordersUrl = "https://api.mercadopago.com/v1/orders";

export function getPaymentsDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Banco de pagamentos indisponível.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function isPixSimulationEnabled() {
  return process.env.VERCEL_ENV === "preview" &&
    ["qa/pix-ciclos-preview", "qa/pix-institucional", "feat/institucional-gestor"].includes(process.env.VERCEL_GIT_COMMIT_REF) &&
    process.env.NEXT_PUBLIC_SUPABASE_URL === "https://gnbrajhnsvfyeswotbxp.supabase.co" &&
    process.env.CLERK_SECRET_KEY?.startsWith("sk_test_");
}

// Institucional: no Preview isolado de QA ou em produção com a chave própria ligada.
export function isInstitutionalPixEnabled() {
  if (isPixSimulationEnabled()) return true;
  return isPixCheckoutEnabled() && process.env.INSTITUTIONAL_PIX_ENABLED === "1";
}

export function isPixCheckoutEnabled() {
  if (isPixSimulationEnabled()) return true;
  return process.env.VERCEL_ENV === "production" && process.env.MERCADO_PAGO_PIX_ENABLED === "1";
}

export async function getPixAccess(userId) {
  return (await getPixEntitlement(userId))?.access_until ?? null;
}

export async function getPixEntitlement(userId) {
  const db = getPaymentsDatabase();
  const cutoff = new Date().toISOString();
  const query = (columns) => db.from("pix_charges")
    .select(columns).eq("clerk_id", userId).gt("access_until", cutoff)
    .order("access_until", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await query("plan_id, billing_cycle, access_until");
  if (error?.code === "42703") {
    const legacy = await query("access_until");
    if (legacy.error) throw legacy.error;
    return legacy.data && { ...legacy.data, plan_id: "creator_pro", billing_cycle: "annual" };
  }
  if (error) throw error;
  return data;
}

// Aceite automático: um convite de escola para o e-mail confirmado da conta é
// ativado no primeiro uso do site, sem passar pelo painel. Erros não bloqueiam a navegação.
export async function acceptPendingInstitutionalInvitations(user) {
  if (!isInstitutionalPixEnabled()) return false;
  const address = user?.primaryEmailAddress;
  if (address?.verification?.status !== "verified") return false;
  const email = address.emailAddress.trim().toLowerCase();
  const db = getPaymentsDatabase();
  const { data, error } = await db.from("institutional_educator_seats").select("organization_id")
    .eq("invitation_email", email).is("educator_clerk_id", null).limit(1);
  if (error || !data?.length) return false;
  const result = await db.rpc("accept_institutional_educator_seat", {
    p_organization_id: data[0].organization_id, p_email: email, p_educator: user.id,
  });
  return result.data === "accepted";
}

export async function getInstitutionalEducatorAccess(userId) {
  if (!isInstitutionalPixEnabled()) return null;

  const db = getPaymentsDatabase();
  const { data: member, error: memberError } = await db.from("profiles")
    .select("org_id").eq("clerk_id", userId).maybeSingle();
  if (memberError) throw memberError;
  if (member?.org_id == null) return null;

  const [seat, organization] = await Promise.all([
    db.from("institutional_educator_seats").select("seat_number")
      .eq("organization_id", member.org_id).eq("educator_clerk_id", userId).maybeSingle(),
    db.from("organizations").select("manager_id").eq("id", member.org_id).maybeSingle(),
  ]);
  if (seat.error) throw seat.error;
  if (organization.error) throw organization.error;
  if (!seat.data || !organization.data?.manager_id) return null;

  const { data: charge, error } = await db.from("pix_charges").select("access_until")
    .eq("plan_id", "manager").eq("organization_id", member.org_id)
    .eq("clerk_id", organization.data.manager_id).gt("access_until", new Date().toISOString())
    .order("access_until", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return charge?.access_until ?? null;
}

const reversalStatuses = ["refunded", "charged_back"];

// Estorno total ou contestação de um Pix: encerra a vigência daquela cobrança
// e marca o lançamento como estornado. Estorno parcial fica para conferência manual.
async function reversePixOrder(order) {
  const payments = order.transactions?.payments;
  if (!Array.isArray(payments) || payments.length !== 1 ||
      !/^[a-f0-9-]{36}$/.test(order.external_reference ?? "")) return "ignored";
  const [payment] = payments;
  if (payment.payment_method?.id !== "pix" || !payment.id) return "ignored";
  const full = reversalStatuses.includes(order.status) || reversalStatuses.includes(payment.status);
  if (!full) return "partial_refund";
  const { data, error } = await getPaymentsDatabase().rpc("refund_pix_charge", {
    p_reference: order.external_reference, p_order_id: order.id, p_payment_id: payment.id,
  });
  if (error) throw error;
  return data;
}

function isReversal(order) {
  const payment = order.transactions?.payments?.[0];
  return reversalStatuses.includes(order.status) || reversalStatuses.includes(payment?.status) ||
    order.status_detail === "partially_refunded" || payment?.status_detail === "partially_refunded";
}

export async function settlePixOrder(order) {
  if (isReversal(order)) return reversePixOrder(order);
  const payments = order.transactions?.payments;
  if (order.status !== "processed" || order.status_detail !== "accredited" ||
      !Array.isArray(payments) || payments.length !== 1 ||
      !/^[a-f0-9-]{36}$/.test(order.external_reference ?? "") ||
      (order.currency_id ? order.currency_id !== "BRL" : order.country_code !== "BRA")) return "ignored";

  const [payment] = payments;
  if (payment.status !== "processed" || payment.status_detail !== "accredited" ||
      payment.payment_method?.id !== "pix" || payment.payment_method?.type !== "bank_transfer" ||
      !payment.id) return "ignored";
  const paid = String(payment.paid_amount ?? order.total_paid_amount ?? "");
  if (!/^\d{1,8}\.\d{2}$/.test(paid) || Number(paid) <= 0 ||
      Number(order.total_amount) !== Number(paid) || Number(payment.amount) !== Number(paid) ||
      (order.total_paid_amount != null && Number(order.total_paid_amount) !== Number(paid))) {
    return "amount_mismatch";
  }
  const database = getPaymentsDatabase();
  const { data, error } = await database.rpc("confirm_pix_charge", {
    p_reference: order.external_reference, p_order_id: order.id,
    p_payment_id: payment.id, p_amount: paid,
  });
  if (error) throw error;
  if (data === "confirmed" || data === "already_confirmed") {
    const { data: charge, error: lookupError } = await database.from("pix_charges")
      .select("clerk_id, payer_name, payer_email").eq("reference", order.external_reference).single();
    if (lookupError || !charge) throw lookupError ?? new Error("Missing confirmed charge");
    const { error: profileError } = await database.from("profiles").upsert({
      clerk_id: charge.clerk_id, name: charge.payer_name, email: charge.payer_email, role: "participant",
    }, { onConflict: "clerk_id", ignoreDuplicates: true });
    // O pagamento já está confirmado: falha no perfil é registrada sem virar erro para quem pagou.
    if (profileError) console.error("Perfil do comprador não registrado:", profileError.code);
  }
  return data;
}

// Cancela no Mercado Pago a ordem de um Pix pendente. Só ordens à espera do pagamento
// podem ser canceladas; se a ordem já mudou de estado (paga, expirada), devolve a ordem
// atual para quem chamou decidir: confirmar o pagamento ou só encerrar a cobrança.
export async function cancelPixOrder(charge) {
  if (!/^ORD[A-Z0-9]{1,77}$/i.test(charge?.order_id ?? "")) throw new Error("Cobrança sem ordem Pix.");
  if (isPixSimulationEnabled()) {
    return {
      id: charge.order_id, status: "canceled", status_detail: "canceled",
      external_reference: charge.reference, total_amount: Number(charge.amount).toFixed(2),
    };
  }
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim();
  if (!token) throw new Error("Credencial do Pix indisponível.");
  const response = await fetch(`${ordersUrl}/${encodeURIComponent(charge.order_id)}/cancel`, {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
    headers: { Authorization: `Bearer ${token}`, "X-Idempotency-Key": `cancel-${charge.reference}` },
  });
  // 409: a ordem já foi cancelada ou não pode mais ser cancelada; vale o estado atual dela.
  if (response.status === 409) return requestPixOrder(charge);
  if (!response.ok) throw new Error("Falha ao cancelar a ordem Pix.");
  const order = await response.json();
  if (order?.id !== charge.order_id || order.external_reference !== charge.reference) {
    throw new Error("Ordem Pix incompatível com a cobrança.");
  }
  return order;
}

export async function requestPixOrder(charge, deviceId) {
  if (isPixSimulationEnabled()) {
    const amount = Number(charge.amount).toFixed(2);
    const suffix = charge.reference.replaceAll("-", "").toUpperCase();
    const id = "ORDQA" + suffix;
    const status = charge.order_id ? "processed" : "action_required";
    const statusDetail = charge.order_id ? "accredited" : "waiting_transfer";
    return {
      id,
      status,
      status_detail: statusDetail,
      currency_id: "BRL",
      external_reference: charge.reference,
      total_amount: amount,
      total_paid_amount: charge.order_id ? amount : "0.00",
      transactions: {
        payments: [{
          id: "PAYQA" + suffix,
          amount,
          status,
          status_detail: statusDetail,
          payment_method: { id: "pix", type: "bank_transfer", qr_code: "SIMULAÇÃO QA — SEM COBRANÇA" },
        }],
      },
    };
  }
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim();
  if (!token) throw new Error("Credencial do Pix indisponível.");
  const headers = { Authorization: `Bearer ${token}` };
  const options = { headers, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000) };
  const amount = Number(charge.amount).toFixed(2);
  const response = charge.order_id
    ? await fetch(`${ordersUrl}/${encodeURIComponent(charge.order_id)}`, options)
    : await fetch(ordersUrl, {
        ...options, method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
          "X-Idempotency-Key": charge.reference,
          ...(deviceId ? { "X-meli-session-id": deviceId } : {}),
        },
        body: JSON.stringify({
          type: "online", processing_mode: "automatic", external_reference: charge.reference,
          total_amount: amount, payer: { email: charge.payer_email },
          items: [{
            title: (charge.plan_id === "student_pro" ? "Aluno Pro"
              : charge.plan_id === "manager" ? "Institucional" : "Educador Pro") +
              (charge.billing_cycle === "monthly" ? " mensal" : " anual"),
            quantity: 1,
            unit_price: amount,
          }],
          transactions: { payments: [{ amount, payment_method: { id: "pix", type: "bank_transfer" } }] },
        }),
      });
  const failedCreation = !charge.order_id && response.status === 402;
  if (!response.ok && !failedCreation) throw new Error("Falha na Orders API.");
  const body = await response.json();
  const order = failedCreation ? body?.data : body;
  if (failedCreation && (
    order?.status !== "failed" ||
    (order.currency ?? order.currency_id) !== "BRL" ||
    !/^0(?:\.00)?$/.test(String(order.total_paid_amount)) ||
    !Array.isArray(order.transactions?.payments) || order.transactions.payments.length !== 1 ||
    order.transactions.payments[0]?.status !== "failed" ||
    Number(order.transactions.payments[0]?.amount) !== Number(amount) ||
    order.transactions.payments[0]?.payment_method?.id !== "pix" ||
    order.transactions.payments[0]?.payment_method?.type !== "bank_transfer"
  )) throw new Error("Falha Pix sem ordem terminal verificável.");

  if (!/^ORD[A-Z0-9]{1,77}$/i.test(order?.id ?? "") ||
      (charge.order_id && order.id !== charge.order_id) ||
      order.external_reference !== charge.reference || Number(order.total_amount) !== Number(amount)) {
    throw new Error("Ordem Pix incompatível com a cobrança.");
  }
  return order;
}
