import { currentUser } from "@clerk/nextjs/server";
import { ASSIGNABLE_ROLES, getProfilesDatabase } from "@/lib/profileServer";

export const dynamic = "force-dynamic";

async function getOwner() {
  const user = await currentUser();
  return user?.publicMetadata?.role === "owner" ? user : null;
}

async function isOwner() {
  return Boolean(await getOwner());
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
  const owner = await getOwner();
  if (!owner) return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!Number.isSafeInteger(body?.id) || !ASSIGNABLE_ROLES.includes(body?.role)) {
    return new Response(null, { status: 400 });
  }
  try {
    const db = getProfilesDatabase();
    if (body.role !== "owner") {
      const { data: target, error: targetError } = await db.from("profiles")
        .select("clerk_id, role").eq("id", body.id).maybeSingle();
      if (targetError) throw targetError;
      if (!target) return new Response(null, { status: 404 });
      // Impede que o proprietário perca o próprio acesso ou que a plataforma fique sem proprietário.
      if (target.clerk_id === owner.id) return Response.json({ error: "self_demotion" }, { status: 409 });
      if (target.role === "owner") {
        const { count, error: countError } = await db.from("profiles")
          .select("id", { count: "exact", head: true }).eq("role", "owner");
        if (countError) throw countError;
        if (count <= 1) return Response.json({ error: "last_owner" }, { status: 409 });
      }
    }
    const { data, error } = await db.from("profiles")
      .update({ role: body.role }).eq("id", body.id).select("id").maybeSingle();
    if (error) throw error;
    if (!data) return new Response(null, { status: 404 });
    return Response.json({ saved: true });
  } catch {
    return new Response(null, { status: 503 });
  }
}
