// Cupons de parceiros (influenciadores): teste do Educador Pro para a audiência e comissão
// sobre o primeiro pagamento de quem usou o cupom. Tabelas partners e partner_redemptions
// (migração 20261215120000). A comissão é calculada a partir de payment_transactions.

const DAY_MS = 24 * 60 * 60 * 1000;
export const PARTNER_FIELDS = "id, name, code, commission_pct, trial_days, active, platform, profile_url, contact, notes, created_at, updated_at";
export const REDEMPTION_FIELDS = "id, partner_id, clerk_id, email, redeemed_at, access_until, commission_paid_at, commission_paid_amount, commission_paid_by";

// Código do cupom: só letras e números, sem acento, em maiúsculas (3 a 20).
export function normalizeCode(value) {
  const code = String(value ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return code.length >= 3 && code.length <= 20 ? code : "";
}

const text = (value, max) => {
  const s = String(value ?? "").replace(/[\u0000-\u001f]/g, " ").trim();
  return s ? s.slice(0, max) : null;
};

// Dados de um parceiro enviados pelo painel do proprietário. Retorna null se faltar nome ou código.
export function cleanPartnerInput(body, { partial = false } = {}) {
  const out = {};
  if (!partial || body?.name !== undefined) {
    const name = text(body?.name, 120);
    if (!name || name.length < 2) return null;
    out.name = name;
  }
  if (!partial || body?.code !== undefined) {
    const code = normalizeCode(body?.code);
    if (!code) return null;
    out.code = code;
  }
  if (body?.commission_pct !== undefined) {
    const pct = Number(body.commission_pct);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) return null;
    out.commission_pct = Math.round(pct * 100) / 100;
  }
  if (body?.trial_days !== undefined) {
    const days = Number(body.trial_days);
    if (!Number.isInteger(days) || days < 1 || days > 60) return null;
    out.trial_days = days;
  }
  if (body?.active !== undefined) out.active = body.active === true;
  for (const [key, max] of [["platform", 40], ["profile_url", 300], ["contact", 200], ["notes", 2000]]) {
    if (body?.[key] !== undefined) out[key] = text(body[key], max);
  }
  return out;
}

export function couponAccessUntil(now = new Date(), days = 15) {
  return new Date(now.getTime() + days * DAY_MS).toISOString();
}

// Quem pode usar: conta que nunca pagou, nunca teve teste nem usou outro cupom, e não tem
// plano de educador no momento (licença de escola, papel atribuído). Devolve o motivo da recusa.
export async function couponEligibility(db, clerkId, currentPlanKey) {
  const checks = await Promise.all([
    db.from("partner_redemptions").select("id", { count: "exact", head: true }).eq("clerk_id", clerkId),
    db.from("payment_transactions").select("id", { count: "exact", head: true }).eq("clerk_id", clerkId),
    db.from("pix_charges").select("reference", { count: "exact", head: true }).eq("clerk_id", clerkId).not("access_until", "is", null),
    db.from("trial_grants").select("id", { count: "exact", head: true }).eq("clerk_id", clerkId).eq("status", "approved"),
  ]);
  const failed = checks.find((r) => r.error);
  if (failed) throw failed.error;
  const [redeemed, payments, charges, trials] = checks.map((r) => r.count || 0);
  if (redeemed) return "already_redeemed";
  if (payments || charges) return "already_paid";
  if (trials) return "already_trial";
  if (currentPlanKey && !["free", "student_pro"].includes(currentPlanKey)) return "has_plan";
  return null;
}

// Parceiro ativo de um código, ou null.
export async function findActivePartner(db, code) {
  const clean = normalizeCode(code);
  if (!clean) return null;
  const { data, error } = await db.from("partners").select("id, name, code, trial_days, active").eq("code", clean).maybeSingle();
  if (error) throw error;
  return data?.active ? data : null;
}

// Registra o uso do cupom. Resultado: { ok, accessUntil } ou { ok: false, reason }.
export async function redeemCoupon(db, { clerkId, email, code, planKey, now = new Date() }) {
  const partner = await findActivePartner(db, code);
  if (!partner) return { ok: false, reason: "invalid_code" };
  const reason = await couponEligibility(db, clerkId, planKey);
  if (reason) return { ok: false, reason };
  const accessUntil = couponAccessUntil(now, partner.trial_days);
  const { error } = await db.from("partner_redemptions").insert({
    partner_id: partner.id, clerk_id: clerkId, email: text(email, 200)?.toLowerCase() ?? null,
    redeemed_at: now.toISOString(), access_until: accessUntil,
  });
  if (error?.code === "23505") return { ok: false, reason: "already_redeemed" };
  if (error) throw error;
  return { ok: true, accessUntil, days: partner.trial_days, partner: partner.name };
}

// Fim do teste por cupom de uma conta, ou null.
export async function getCouponAccess(db, clerkId, now = new Date()) {
  const { data, error } = await db.from("partner_redemptions").select("access_until")
    .eq("clerk_id", clerkId).gt("access_until", now.toISOString())
    .order("access_until", { ascending: false }).limit(1).maybeSingle();
  if (error) return null;
  return data?.access_until ?? null;
}

const round2 = (n) => Math.round(n * 100) / 100;

// Relatório do painel: situação de cada uso e comissão de cada parceiro.
// Comissão = percentual do parceiro sobre o primeiro pagamento da conta feito depois do cupom
// (mensal ou anual, sobre o valor pago). Pagamento estornado não gera comissão.
export function partnerReport(partners, redemptions, transactions, now = Date.now()) {
  const byClerk = new Map();
  for (const t of transactions || []) {
    if (!t?.clerk_id || !t.paid_at) continue;
    (byClerk.get(t.clerk_id) || byClerk.set(t.clerk_id, []).get(t.clerk_id)).push(t);
  }
  const partnerOf = new Map((partners || []).map((p) => [p.id, p]));
  const uses = (redemptions || []).map((r) => {
    const partner = partnerOf.get(r.partner_id);
    const first = (byClerk.get(r.clerk_id) || [])
      .filter((t) => Date.parse(t.paid_at) >= Date.parse(r.redeemed_at))
      .sort((a, b) => Date.parse(a.paid_at) - Date.parse(b.paid_at))[0];
    let state = Date.parse(r.access_until) > now ? "trial" : "expired";
    let commission = 0;
    if (first) {
      state = first.status === "approved" ? "subscribed" : first.status === "refunded" ? "refunded" : "pending";
      if (state === "subscribed") commission = round2(Number(first.gross_amount || 0) * Number(partner?.commission_pct || 0) / 100);
    }
    return {
      ...r, state, commission,
      payment: first ? { amount: Number(first.gross_amount), billing_cycle: first.billing_cycle, plan_id: first.plan_id, paid_at: first.paid_at } : null,
      paid: Boolean(r.commission_paid_at),
    };
  });
  const summary = (partners || []).map((p) => {
    const mine = uses.filter((u) => u.partner_id === p.id);
    return {
      ...p,
      redemptions: mine.length,
      inTrial: mine.filter((u) => u.state === "trial").length,
      subscribed: mine.filter((u) => u.state === "subscribed").length,
      commissionDue: round2(mine.filter((u) => u.state === "subscribed" && !u.paid).reduce((s, u) => s + u.commission, 0)),
      commissionPaid: round2(mine.reduce((s, u) => s + Number(u.commission_paid_amount || 0), 0)),
    };
  });
  return { partners: summary, uses };
}
