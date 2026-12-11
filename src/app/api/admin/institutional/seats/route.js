// Ampliação do limite de vagas de educador de uma instituição, só pelo proprietário.
// Conferência dupla: o papel "owner" no Clerk (aqui) e profiles.role = 'owner' no banco
// (set_institutional_seat_limit). O ID do proprietário vem da sessão, nunca do corpo.
// Nesta etapa o limite só aumenta (5 a 100) e continua valendo nas renovações da escola.
import { currentUser } from "@clerk/nextjs/server";
import { getPaymentsDatabase } from "@/lib/pixCheckout";

export const dynamic = "force-dynamic";

const STATUS_CODES = { invalid: 400, forbidden: 403, not_found: 404, decrease_not_allowed: 409 };

export async function POST(request) {
  const owner = await currentUser();
  if (!owner?.id || owner.publicMetadata?.role !== "owner") {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const organizationId = typeof body?.organizationId === "string" ? body.organizationId.trim() : "";
  const newLimit = body?.newLimit;
  if (!/^[1-9]\d{0,17}$/.test(organizationId) || !Number.isInteger(newLimit) || newLimit < 5 || newLimit > 100) {
    return Response.json({ error: "invalid" }, { status: 400 });
  }

  const { data, error } = await getPaymentsDatabase().rpc("set_institutional_seat_limit", {
    p_organization_id: organizationId,
    p_owner: owner.id,
    p_new_limit: newLimit,
  });
  if (error) {
    console.error("[Institucional] Falha ao ampliar vagas:", error.message);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }

  const status = data?.status;
  if (status === "updated" || status === "unchanged") {
    return Response.json({ status, limit: data.limit, previous: data.previous });
  }
  if (typeof status === "string" && Object.hasOwn(STATUS_CODES, status)) {
    return Response.json(
      status === "decrease_not_allowed" ? { error: status, limit: data.limit } : { error: status },
      { status: STATUS_CODES[status] },
    );
  }
  console.error("[Institucional] Resposta inesperada ao ampliar vagas:", status);
  return Response.json({ error: "unavailable" }, { status: 503 });
}
