// Uso do cupom de parceiro por uma conta logada: libera o teste do Educador Pro (15 dias).
import { currentUser } from "@clerk/nextjs/server";
import { getServiceDatabase, resolvePlanForUser } from "@/lib/serverPlan";
import { redeemCoupon } from "@/lib/partnerCoupons";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store" };

export async function POST(request) {
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401 });
  const db = getServiceDatabase();
  if (!db) return new Response(null, { status: 503 });
  const body = await request.json().catch(() => null);
  try {
    const plan = await resolvePlanForUser(user);
    if (plan.lookupFailed) return Response.json({ ok: false, reason: "unavailable" }, { status: 503, headers: noStore });
    const email = user.primaryEmailAddress?.emailAddress ?? user.emailAddresses?.[0]?.emailAddress ?? null;
    const result = await redeemCoupon(db, { clerkId: user.id, email, code: body?.code, planKey: plan.key });
    return Response.json(result, { status: result.ok ? 200 : 409, headers: noStore });
  } catch (error) {
    console.error("[Cupom] Falha ao usar cupom:", error?.code || error?.message);
    return Response.json({ ok: false, reason: "unavailable" }, { status: 503, headers: noStore });
  }
}
