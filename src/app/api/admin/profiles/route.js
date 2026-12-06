import { currentUser } from "@clerk/nextjs/server";
import { ASSIGNABLE_ROLES, getProfilesDatabase } from "@/lib/profileServer";

export const dynamic = "force-dynamic";

async function isOwner() {
  return (await currentUser())?.publicMetadata?.role === "owner";
}

// Lista de perfis para o painel do proprietário.
export async function GET() {
  if (!await isOwner()) return new Response(null, { status: 403 });
  try {
    const db = getProfilesDatabase();
    const rows = [];
    const pageSize = 1000;
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await db.from("profiles")
        .select("id, created_at, name, email, clerk_id, role, org_id, data_nascimento")
        .order("created_at", { ascending: false }).order("id")
        .range(offset, offset + pageSize - 1);
      if (error) throw error;
      rows.push(...data);
      if (data.length < pageSize) break;
    }
    return Response.json({ profiles: rows }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return new Response(null, { status: 503 });
  }
}

// Troca o papel de um perfil. A sincronização com o Clerk continua em /api/admin/update-role.
export async function PATCH(request) {
  if (!await isOwner()) return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!Number.isSafeInteger(body?.id) || !ASSIGNABLE_ROLES.includes(body?.role)) {
    return new Response(null, { status: 400 });
  }
  try {
    const { data, error } = await getProfilesDatabase().from("profiles")
      .update({ role: body.role }).eq("id", body.id).select("id").maybeSingle();
    if (error) throw error;
    if (!data) return new Response(null, { status: 404 });
    return Response.json({ saved: true });
  } catch {
    return new Response(null, { status: 503 });
  }
}
