import { currentUser } from "@clerk/nextjs/server";
import { getArenaRewardAccess } from "@/lib/arenaEngine";
import { getTrialAccess } from "@/lib/trials";
import { normalizeSchoolName } from "@/lib/schoolName";
import { acceptPendingInstitutionalInvitations, cancelPixOrder, getPaymentsDatabase, getInstitutionalEducatorAccess, getPixEntitlement, getPixAccess, isInstitutionalPixEnabled, isPixCheckoutEnabled, isPixSimulationEnabled, requestPixOrder, settlePixOrder } from "@/lib/pixCheckout";
import { PIX_ORDER_ID, pixChargeStatus } from "@/lib/pixStatus";

export async function GET(request) {
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401 });
  // Consulta leve da tela do QR Code (a cada 3 s): só lê a cobrança da própria conta no banco.
  const orderId = new URL(request.url).searchParams.get("orderId");
  if (orderId !== null) {
    if (!PIX_ORDER_ID.test(orderId)) return new Response(null, { status: 400 });
    try {
      const { data, error } = await getPaymentsDatabase().from("pix_charges")
        .select("access_until, pending").eq("clerk_id", user.id).eq("order_id", orderId).maybeSingle();
      if (error) throw error;
      if (!data) return new Response(null, { status: 404 });
      return Response.json(pixChargeStatus(data), { headers: { "Cache-Control": "private, no-store" } });
    } catch {
      return new Response(null, { status: 503 });
    }
  }
  try {
    const entitlement = await getPixEntitlement(user.id);
    let seatAccessUntil = !entitlement ? await getInstitutionalEducatorAccess(user.id) : null;
    if (!entitlement && !seatAccessUntil &&
        await acceptPendingInstitutionalInvitations(user).catch(() => false)) {
      seatAccessUntil = await getInstitutionalEducatorAccess(user.id);
    }
    // Teste de 15 dias do Educador Pro, aprovado pelo proprietário.
    const trialUntil = !entitlement && !seatAccessUntil
      ? await getTrialAccess(getPaymentsDatabase(), user.id) : null;
    // Prêmio da Arena (1 mês de Aluno Pro): vale só quando não há plano pago, licença de escola nem teste.
    const arenaRewardUntil = !entitlement && !seatAccessUntil && !trialUntil
      ? await getArenaRewardAccess(getPaymentsDatabase(), user.id) : null;
    const summary = {
      enabled: isPixCheckoutEnabled(),
      simulation: isPixSimulationEnabled(),
      institutionalEnabled: isInstitutionalPixEnabled(),
      accessUntil: entitlement?.access_until ?? seatAccessUntil ?? trialUntil ?? arenaRewardUntil,
      planId: entitlement?.plan_id === "manager" ? "institutional" : entitlement?.plan_id ?? (seatAccessUntil || trialUntil ? "creator_pro" : arenaRewardUntil ? "student_pro" : null),
      arenaReward: Boolean(arenaRewardUntil),
      trial: Boolean(trialUntil),
      billingCycle: entitlement?.billing_cycle ?? null,
    };
    if (new URL(request.url).searchParams.get("view") !== "summary") return Response.json(summary);
    const { data, error } = await getPaymentsDatabase().from("payment_transactions")
      .select("plan_id, plan_name, billing_cycle, payment_method, gross_amount, status, paid_at, gateway_tx_id")
      .eq("clerk_id", user.id).order("paid_at", { ascending: false }).limit(50);
    if (error) throw error;
    const payments = data.map((payment) => payment.plan_id === "manager"
      ? { ...payment, plan_id: "institutional" } : payment);
    return Response.json({ ...summary, payments }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return new Response(null, { status: 503 });
  }
}

export async function POST(request) {
  if (!isPixCheckoutEnabled()) return new Response(null, { status: 404 });
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401 });
  const email = isPixSimulationEnabled()
    ? user.emailAddresses.find((address) =>
        address.emailAddress.includes("+clerk_test@") && address.verification?.status === "verified")
    : user.primaryEmailAddress;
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
  const institutional = planId === "institutional" && isInstitutionalPixEnabled();
  const chargePlanId = institutional ? "manager" : planId;
  if ((!institutional && !["student_pro", "creator_pro"].includes(planId)) ||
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
        (charge.plan_id !== chargePlanId || charge.billing_cycle !== billingCycle)) {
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
      if (active && active.plan_id !== chargePlanId) {
        return Response.json({ reason: "active_other_plan" }, { status: 409 });
      }
      let organizationId;
      if (institutional) {
        const { data: organization, error: organizationError } = await db.from("organizations")
          .select("id").eq("manager_id", user.id).maybeSingle();
        if (organizationError) throw organizationError;
        organizationId = organization?.id;
        if (!organizationId) {
          // Primeira compra do Institucional: a escola nasce com o gestor como responsável.
          const name = normalizeSchoolName(body.schoolName, user.fullName || email.emailAddress);
          const { data: created, error: createError } = await db.from("organizations")
            .insert({ name, manager_id: user.id }).select("id").single();
          if (createError?.code === "23505") return Response.json({ reason: "retry" }, { status: 409 });
          if (createError) throw createError;
          organizationId = created.id;
        }
      }
      const { data: plan, error: planError } = await db.from("subscription_plans")
        .select("monthly_price, annual_total_price, annual_monthly_price").eq("id", planId).eq("is_active", true).single();
      if (planError) throw planError;
      const cents = billingCycle === "monthly"
        ? Math.round(Number(plan.monthly_price) * 100)
        : Math.round(Number(plan.annual_total_price ?? Number(plan.annual_monthly_price) * 12) * 100);
      if (cents !== body.expectedCents) return Response.json({ reason: "price_changed" }, { status: 409 });
      ({ data: charge, error } = await db.from("pix_charges").insert({
        plan_id: chargePlanId, billing_cycle: billingCycle,
        ...(institutional ? { organization_id: organizationId } : {}),
        clerk_id: user.id, payer_email: email.emailAddress,
        payer_name: user.fullName || email.emailAddress, amount: (cents / 100).toFixed(2),
      }).select().single());
      if (error?.code === "PXP01") return Response.json({ reason: "active_other_plan" }, { status: 409 });
      if (error?.code === "23505") ({ data: charge, error } = await pending());
      if (error || !charge) throw error ?? new Error("Cobrança indisponível.");
    }

    if (!body.orderId && (charge.plan_id !== chargePlanId || charge.billing_cycle !== billingCycle)) {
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

const closedStatuses = ["expired", "canceled", "failed"];

// Cancela o Pix pendente da própria conta para liberar a escolha de outro plano ou ciclo.
// Se o pagamento já tiver sido feito, confirma o plano em vez de cancelar.
export async function DELETE() {
  if (!isPixCheckoutEnabled()) return new Response(null, { status: 404 });
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401 });
  try {
    const db = getPaymentsDatabase();
    let { data: charge, error } = await db.from("pix_charges").select("*")
      .eq("clerk_id", user.id).eq("pending", true).maybeSingle();
    if (error) throw error;
    if (!charge || charge.access_until) return Response.json({ status: "none" });
    const close = async () => {
      const { error: closeError } = await db.from("pix_charges").update({ pending: false })
        .eq("reference", charge.reference).eq("clerk_id", user.id).is("access_until", null);
      if (closeError) throw closeError;
      return Response.json({ status: "canceled" });
    };
    if (!charge.order_id) {
      // A ordem pode ter sido criada sem o vínculo gravado: a chave idempotente devolve a
      // mesma ordem, que é vinculada antes do cancelamento.
      const created = await requestPixOrder(charge);
      const { error: bindError } = await db.from("pix_charges").update({ order_id: created.id })
        .eq("reference", charge.reference).is("order_id", null);
      if (bindError) throw bindError;
      charge = { ...charge, order_id: created.id };
      if (closedStatuses.includes(created.status)) return close();
    }
    const order = await cancelPixOrder(charge);
    if (order.status === "processed") {
      const result = await settlePixOrder(order);
      if (!["confirmed", "already_confirmed"].includes(result)) throw new Error("Confirmação inválida.");
      // Informa qual plano foi pago: pode ser outro plano que não o aberto na tela.
      return Response.json({
        status: "paid", accessUntil: await getPixAccess(user.id),
        planId: charge.plan_id === "manager" ? "institutional" : charge.plan_id,
        billingCycle: charge.billing_cycle,
      });
    }
    if (closedStatuses.includes(order.status)) return close();
    return Response.json({ reason: "not_cancelable" }, { status: 409 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
