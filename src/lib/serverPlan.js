// Plano efetivo de um usuário, calculado no servidor.
// Papel atribuído (publicMetadata do Clerk) + plano vigente: Pix pago, licença de escola ou prêmio da Arena.
import { currentUser } from "@clerk/nextjs/server";
import { createClient } from "@supabase/supabase-js";
import { resolveUserPlan } from "@/lib/planLimits";

export function getServiceDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
}

export async function resolvePlanForUser(user) {
  const role = user?.publicMetadata?.role || "participant";
  const tier = user?.publicMetadata?.plan_tier || "free";
  let plan = resolveUserPlan(role, tier);
  if (!user?.id || !["free", "student_pro"].includes(plan.key)) return plan;
  try {
    // Um plano já pago continua valendo mesmo com as vendas por Pix pausadas (como em GET /api/payments/pix).
    const { getInstitutionalEducatorAccess, getPixEntitlement } = await import("@/lib/pixCheckout");
    const entitlement = await getPixEntitlement(user.id);
    if (entitlement) return resolveUserPlan(role, entitlement.plan_id === "manager" ? "institutional" : entitlement.plan_id);
    if (await getInstitutionalEducatorAccess(user.id)) return resolveUserPlan(role, "creator_pro");
    // Teste de 15 dias aprovado pelo proprietário (vence sozinho).
    const trialDb = getServiceDatabase();
    const { getTrialAccess } = await import("@/lib/trials");
    if (trialDb && await getTrialAccess(trialDb, user.id)) return resolveUserPlan(role, "creator_pro");
    if (plan.key === "free") {
      const db = getServiceDatabase();
      const { getArenaRewardAccess } = await import("@/lib/arenaEngine");
      if (db && await getArenaRewardAccess(db, user.id)) plan = resolveUserPlan(role, "student_pro");
    }
  } catch (error) {
    console.error("[Plano] Falha ao consultar o plano vigente:", error?.message);
    // Marca a consulta incompleta: quem limita recursos (ex.: salas do Explorador) não deve bloquear quem pode ter pago.
    return { ...plan, lookupFailed: true };
  }
  return plan;
}

// Usuário da requisição + plano efetivo + se é proprietário da plataforma.
export async function getRequesterWithPlan() {
  const user = await currentUser();
  if (!user) return null;
  const role = String(user.publicMetadata?.role || "");
  return {
    user,
    userId: user.id,
    isOwner: role === "owner" || role === "admin",
    plan: await resolvePlanForUser(user),
    authorName: [user.firstName, user.lastName].filter(Boolean).join(" ") || user.username || "Educador",
  };
}
