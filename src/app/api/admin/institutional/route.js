// Liberação do plano Institucional pelo proprietário, sem Pix.
// grant: cria a escola (se ainda não existir) com a conta como gestora e libera 1 mês;
// renew: soma 1 mês ao fim da vigência; end: encerra só a liberação manual.
// O plano vem da vigência no banco (pix_charges, source = 'owner_grant'): quando vence, o gestor e
// os membros indicados voltam ao básico sozinhos. Por isso a conta fica com o papel básico no Clerk;
// um papel permanente ("manager") manteria o Institucional para sempre.
import { clerkClient, currentUser } from "@clerk/nextjs/server";
import { getPaymentsDatabase } from "@/lib/pixCheckout";
import { getProfilesDatabase } from "@/lib/profileServer";
import { normalizeSchoolName } from "@/lib/schoolName";

export const dynamic = "force-dynamic";

const ACTIONS = new Set(["grant", "renew", "end"]);
const CONFLICTS = new Set(["other_school", "other_plan", "invalid_name"]);

export async function POST(request) {
  const owner = await currentUser();
  if (owner?.publicMetadata?.role !== "owner") return new Response(null, { status: 403 });

  const body = await request.json().catch(() => null);
  const targetClerkId = typeof body?.targetClerkId === "string" ? body.targetClerkId.trim() : "";
  const action = body?.action;
  if (!/^user_[A-Za-z0-9]+$/.test(targetClerkId) || !ACTIONS.has(action)) {
    return Response.json({ error: "invalid" }, { status: 400 });
  }
  if (targetClerkId === owner.id) return Response.json({ error: "self" }, { status: 409 });

  const client = await clerkClient();
  const target = await client.users.getUser(targetClerkId).catch(() => null);
  if (!target) return Response.json({ error: "clerk_missing" }, { status: 404 });
  if (target.publicMetadata?.role === "owner") return Response.json({ error: "owner_target" }, { status: 409 });

  const email = target.primaryEmailAddress?.emailAddress ?? target.emailAddresses?.[0]?.emailAddress ?? "";
  const fullName = target.fullName || [target.firstName, target.lastName].filter(Boolean).join(" ") || target.username || "";
  const { data, error } = await getPaymentsDatabase().rpc("grant_institutional_access", {
    p_manager: targetClerkId,
    p_payer_name: fullName || email,
    p_payer_email: email,
    p_school_name: normalizeSchoolName(body.schoolName, fullName || email),
    p_action: action,
  });
  if (error) {
    console.error("[Institucional] Falha na liberação:", error.message);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }

  const status = data?.status;
  if (status === "invalid") return Response.json({ error: "invalid" }, { status: 400 });
  if (CONFLICTS.has(status)) return Response.json({ error: status }, { status: 409 });

  let roleReset = true;
  if (status === "granted" || status === "already_active") {
    const role = target.publicMetadata?.role ?? "participant";
    const tier = target.publicMetadata?.plan_tier ?? "free";
    if (role !== "participant" || tier !== "free") {
      roleReset = await client.users.updateUserMetadata(targetClerkId, {
        publicMetadata: { role: "participant", plan_tier: "free" },
      }).then(() => true).catch((clerkError) => {
        console.error("[Institucional] Papel não voltou ao básico no Clerk:", clerkError?.message);
        return false;
      });
    }
    // O webhook do Clerk também copia o papel; gravar aqui evita a janela até o eco.
    const { error: profileError } = await getProfilesDatabase().from("profiles")
      .update({ role: "participant" }).eq("clerk_id", targetClerkId).neq("role", "participant");
    if (profileError) console.error("[Institucional] Perfil não voltou ao básico:", profileError.message);
  }

  return Response.json({
    status,
    accessUntil: data?.access_until ?? null,
    organizationId: data?.organization_id ?? null,
    roleReset,
  });
}
