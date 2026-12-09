// Parceiros (influenciadores) no painel do proprietário: cupons, usos e comissões.
import { currentUser } from "@clerk/nextjs/server";
import { getServiceDatabase } from "@/lib/serverPlan";
import { PARTNER_FIELDS, REDEMPTION_FIELDS, cleanPartnerInput, partnerReport } from "@/lib/partnerCoupons";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store" };
const UUID = /^[0-9a-f-]{36}$/i;

async function owner() {
  const user = await currentUser();
  return user?.publicMetadata?.role === "owner" ? user : null;
}

export async function GET() {
  if (!await owner()) return new Response(null, { status: 403 });
  const db = getServiceDatabase();
  if (!db) return new Response(null, { status: 503 });
  try {
    const { data: partners, error } = await db.from("partners").select(PARTNER_FIELDS).order("created_at", { ascending: false });
    if (error) throw error;
    const { data: redemptions, error: rError } = await db.from("partner_redemptions").select(REDEMPTION_FIELDS)
      .order("redeemed_at", { ascending: false }).limit(5000);
    if (rError) throw rError;
    const clerkIds = [...new Set(redemptions.map((r) => r.clerk_id))];
    const transactions = [];
    for (let i = 0; i < clerkIds.length; i += 200) {
      const { data, error: tError } = await db.from("payment_transactions")
        .select("clerk_id, gross_amount, status, paid_at, billing_cycle, plan_id").in("clerk_id", clerkIds.slice(i, i + 200));
      if (tError) throw tError;
      transactions.push(...data);
    }
    return Response.json(partnerReport(partners, redemptions, transactions), { headers: noStore });
  } catch {
    return new Response(null, { status: 503 });
  }
}

// Cadastro de parceiro.
export async function POST(request) {
  if (!await owner()) return new Response(null, { status: 403 });
  const db = getServiceDatabase();
  if (!db) return new Response(null, { status: 503 });
  const input = cleanPartnerInput(await request.json().catch(() => null));
  if (!input) return Response.json({ error: "invalid" }, { status: 400, headers: noStore });
  const { data, error } = await db.from("partners").insert(input).select(PARTNER_FIELDS).single();
  if (error?.code === "23505") return Response.json({ error: "code_taken" }, { status: 409, headers: noStore });
  if (error) return new Response(null, { status: 503 });
  return Response.json({ partner: data }, { headers: noStore });
}

// Edição do parceiro ({ id, ...campos }) ou registro do pagamento da comissão ({ redemptionId, amount }).
export async function PATCH(request) {
  const user = await owner();
  if (!user) return new Response(null, { status: 403 });
  const db = getServiceDatabase();
  if (!db) return new Response(null, { status: 503 });
  const body = await request.json().catch(() => null);
  if (typeof body?.redemptionId === "string") {
    const amount = Number(body.amount);
    if (!UUID.test(body.redemptionId) || !Number.isFinite(amount) || amount < 0 || amount > 1e6) return new Response(null, { status: 400 });
    const { data, error } = await db.from("partner_redemptions")
      .update({ commission_paid_at: new Date().toISOString(), commission_paid_amount: Math.round(amount * 100) / 100, commission_paid_by: user.id })
      .eq("id", body.redemptionId).is("commission_paid_at", null).select("id").maybeSingle();
    if (error) return new Response(null, { status: 503 });
    if (!data) return Response.json({ error: "already_paid" }, { status: 409, headers: noStore });
    return Response.json({ ok: true }, { headers: noStore });
  }
  if (typeof body?.id !== "string" || !UUID.test(body.id)) return new Response(null, { status: 400 });
  const { id, ...fields } = body;
  const patch = cleanPartnerInput(fields, { partial: true });
  if (!patch || !Object.keys(patch).length) return Response.json({ error: "invalid" }, { status: 400, headers: noStore });
  const { data, error } = await db.from("partners").update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id).select(PARTNER_FIELDS).maybeSingle();
  if (error?.code === "23505") return Response.json({ error: "code_taken" }, { status: 409, headers: noStore });
  if (error) return new Response(null, { status: 503 });
  if (!data) return new Response(null, { status: 404 });
  return Response.json({ partner: data }, { headers: noStore });
}
