import { currentUser } from "@clerk/nextjs/server";
import { getPaymentsDatabase, getPixEntitlement, getPixAccess, isPixCheckoutEnabled, requestPixOrder, settlePixOrder } from "@/lib/pixCheckout";

export async function GET(request) {
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401 });
  try {
    const entitlement = await getPixEntitlement(user.id);
    const summary = {
      enabled: isPixCheckoutEnabled(),
      accessUntil: entitlement?.access_until ?? null,
      planId: entitlement?.plan_id ?? null,
      billingCycle: entitlement?.billing_cycle ?? null,
    };
    if (new URL(request.url).searchParams.get("view") !== "summary") return Response.json(summary);
    const { data, error } = await getPaymentsDatabase().from("payment_transactions")
      .select("plan_id, plan_name, billing_cycle, payment_method, gross_amount, status, paid_at, gateway_tx_id")
      .eq("clerk_id", user.id).order("paid_at", { ascending: false }).limit(50);
    if (error) throw error;
    return Response.json({ ...summary, payments: data }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return new Response(null, { status: 503 });
  }
}

export async function POST(request) {
  if (!isPixCheckoutEnabled()) return new Response(null, { status: 404 });
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401 });
  const email = user.primaryEmailAddress;
  if (email?.verification?.status !== "verified") return new Response(null, { status: 422 });
  const body = await request.json().catch(() => null);
  if (body?.orderId != null && !/^ORD[A-Z0-9]{1,77}$/i.test(body.orderId)) {
    return new Response(null, { status: 400 });
  }
  if (!Number.isSafeInteger(body?.expectedCents) || body.expectedCents <= 0) {
    return new Response(null, { status: 400 });
  }

  const planId = body.planId ?? "creator_pro";
  const billingCycle = body.billingCycle ?? "annual";
  if (!["student_pro", "creator_pro"].includes(planId) ||
      !["monthly", "annual"].includes(billingCycle)) {
    return new Response(null, { status: 400 });
  }

  try {
    const db = getPaymentsDatabase();
    const pending = () => db.from("pix_charges").select("*")
      .eq("clerk_id", user.id).eq("pending", true).maybeSingle();
    let { data: charge, error } = body.orderId
      ? await db.from("pix_charges").select("*").eq("clerk_id", user.id)
        .eq("order_id", body.orderId).maybeSingle()
      : await pending();
    if (error) throw error;
    if (body.orderId && !charge) return new Response(null, { status: 404 });
    if (charge?.access_until) {
      return Response.json({ orderId: charge.order_id, status: "paid", accessUntil: charge.access_until });
    }
    // Uma cobrança pendente de outro plano ou ciclo não pode bloquear a compra
    // para sempre: se a ordem já expirou, foi cancelada ou falhou, ela é encerrada.
    if (!body.orderId && charge?.order_id &&
        (charge.plan_id !== planId || charge.billing_cycle !== billingCycle)) {
      const previous = await requestPixOrder(charge);
      if (["expired", "canceled", "failed"].includes(previous.status)) {
        const { error: closeError } = await db.from("pix_charges").update({ pending: false })
          .eq("reference", charge.reference).is("access_until", null);
        if (closeError) throw closeError;
        charge = null;
      }
    }
    if (!charge) {
      const active = await getPixEntitlement(user.id);
      if (active && active.plan_id !== planId) {
        return Response.json({ reason: "active_other_plan" }, { status: 409 });
      }
      const { data: plan, error: planError } = await db.from("subscription_plans")
        .select("monthly_price, annual_total_price, annual_monthly_price").eq("id", planId).eq("is_active", true).single();
      if (planError) throw planError;
      const cents = billingCycle === "monthly"
        ? Math.round(Number(plan.monthly_price) * 100)
        : Math.round(Number(plan.annual_total_price ?? Number(plan.annual_monthly_price) * 12) * 100);
      if (cents !== body.expectedCents) return Response.json({ reason: "price_changed" }, { status: 409 });
      ({ data: charge, error } = await db.from("pix_charges").insert({
        plan_id: planId, billing_cycle: billingCycle,
        clerk_id: user.id, payer_email: email.emailAddress,
        payer_name: user.fullName || email.emailAddress, amount: (cents / 100).toFixed(2),
      }).select().single());
      if (error?.code === "PXP01") return Response.json({ reason: "active_other_plan" }, { status: 409 });
      if (error?.code === "23505") ({ data: charge, error } = await pending());
      if (error || !charge) throw error ?? new Error("Cobrança indisponível.");
    }

    if (!body.orderId && (charge.plan_id !== planId || charge.billing_cycle !== billingCycle)) {
      return Response.json({ reason: "pending_other_purchase" }, { status: 409 });
    }
    const deviceId = typeof body.deviceId === "string" && /^[A-Za-z0-9._~+\/=-]{1,256}$/.test(body.deviceId)
      ? body.deviceId : undefined;
    const order = await requestPixOrder(charge, deviceId);
    if (!charge.order_id) {
      const { error: bindError } = await db.from("pix_charges").update({ order_id: order.id })
        .eq("reference", charge.reference).is("order_id", null);
      if (bindError) throw bindError;
    }
    if (order.status === "processed") {
      const result = await settlePixOrder(order);
      if (!["confirmed", "already_confirmed"].includes(result)) throw new Error("Confirmação inválida.");
      return Response.json({ orderId: order.id, status: "paid", accessUntil: await getPixAccess(user.id) });
    }
    if (["expired", "canceled", "failed"].includes(order.status)) {
      const { error: closeError } = await db.from("pix_charges").update({ pending: false })
        .eq("reference", charge.reference).is("access_until", null);
      if (closeError) throw closeError;
      return Response.json({ status: order.status });
    }
    const pix = order.transactions?.payments?.[0]?.payment_method;
    return Response.json({
      orderId: order.id, status: "pending", amount: Number(charge.amount),
      code: pix?.id === "pix" ? pix.qr_code : null,
      image: pix?.id === "pix" ? pix.qr_code_base64 : null,
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
