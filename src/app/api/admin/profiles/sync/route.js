import { clerkClient, currentUser } from "@clerk/nextjs/server";
import { getProfilesDatabase, insertMissingProfiles, profileFromClerkUser } from "@/lib/profileServer";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store" };
const CLERK_PAGE = 100;
const MAX_CLERK_PAGES = 100; // até 10 mil contas por sincronização

async function isOwner() {
  const user = await currentUser();
  return user?.publicMetadata?.role === "owner";
}

async function listClerkUsers() {
  const client = await clerkClient();
  const users = [];
  for (let page = 0; page < MAX_CLERK_PAGES; page++) {
    const { data } = await client.users.getUserList({
      limit: CLERK_PAGE, offset: page * CLERK_PAGE, orderBy: "created_at",
    });
    users.push(...data);
    if (data.length < CLERK_PAGE) break;
  }
  return users;
}

async function listProfileClerkIds(db) {
  const ids = new Set();
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await db.from("profiles")
      .select("clerk_id").order("id").range(offset, offset + pageSize - 1);
    if (error) throw error;
    for (const row of data) if (row.clerk_id) ids.add(row.clerk_id);
    if (data.length < pageSize) break;
  }
  return ids;
}

// Contas do Clerk que ainda não têm perfil.
async function findMissing(db) {
  const [clerkUsers, profileIds] = await Promise.all([listClerkUsers(), listProfileClerkIds(db)]);
  const missing = clerkUsers.filter((user) => !profileIds.has(user.id)).map(profileFromClerkUser);
  return { clerkTotal: clerkUsers.length, missing };
}

const preview = (rows) => rows.map(({ clerk_id, name, email }) => ({ clerk_id, name, email }));

// Prévia: lista as contas do Clerk sem perfil, sem gravar nada.
export async function GET() {
  if (!await isOwner()) return new Response(null, { status: 403 });
  try {
    const { clerkTotal, missing } = await findMissing(getProfilesDatabase());
    return Response.json({ clerkTotal, missing: preview(missing) }, { headers: noStore });
  } catch {
    return new Response(null, { status: 503 });
  }
}

// Cria os perfis que faltam, no plano gratuito. Perfis existentes não são alterados.
export async function POST() {
  if (!await isOwner()) return new Response(null, { status: 403 });
  try {
    const db = getProfilesDatabase();
    const { clerkTotal, missing } = await findMissing(db);
    const created = [];
    const failed = [];
    try {
      created.push(...await insertMissingProfiles(db, missing));
    } catch {
      // Um registro com problema não impede os demais.
      for (const row of missing) {
        try {
          created.push(...await insertMissingProfiles(db, [row]));
        } catch {
          failed.push(row);
        }
      }
    }
    return Response.json({ clerkTotal, created: created.length, failed: preview(failed) }, { headers: noStore });
  } catch {
    return new Response(null, { status: 503 });
  }
}
