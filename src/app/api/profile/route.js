import { auth, currentUser } from "@clerk/nextjs/server";
import {
  getProfilesDatabase, insertMissingProfiles, profileFromClerkUser, sanitizePreferences,
} from "@/lib/profileServer";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store" };

const readProfile = (db, userId) => db.from("profiles")
  .select("role, game_preferences").eq("clerk_id", userId).maybeSingle();

// Perfil da própria conta: papel e preferências de jogo.
// Se a conta existe no Clerk mas ainda não tem perfil (o webhook de criação não
// chegou), o perfil é criado aqui, no primeiro acesso, com o plano gratuito.
export async function GET() {
  const { userId } = await auth();
  if (!userId) return new Response(null, { status: 401 });
  try {
    const db = getProfilesDatabase();
    let { data, error } = await readProfile(db, userId);
    if (error) throw error;
    if (!data) {
      const user = await currentUser();
      if (user?.id === userId) {
        await insertMissingProfiles(db, [profileFromClerkUser(user)]);
        ({ data, error } = await readProfile(db, userId));
        if (error) throw error;
      }
    }
    return Response.json({ role: data?.role ?? null, game_preferences: data?.game_preferences ?? null },
      { headers: noStore });
  } catch {
    return new Response(null, { status: 503 });
  }
}

// Atualiza somente as preferências de jogo da própria conta.
export async function PATCH(request) {
  const { userId } = await auth();
  if (!userId) return new Response(null, { status: 401 });
  const body = await request.json().catch(() => null);
  const preferences = sanitizePreferences(body?.game_preferences);
  if (!preferences) return new Response(null, { status: 400 });
  try {
    const db = getProfilesDatabase();
    const { data: current, error: readError } = await db.from("profiles")
      .select("game_preferences").eq("clerk_id", userId).maybeSingle();
    if (readError) throw readError;
    if (!current) return new Response(null, { status: 404 });
    const { error } = await db.from("profiles")
      .update({ game_preferences: { ...(current.game_preferences ?? {}), ...preferences } })
      .eq("clerk_id", userId);
    if (error) throw error;
    return Response.json({ saved: true }, { headers: noStore });
  } catch {
    return new Response(null, { status: 503 });
  }
}
