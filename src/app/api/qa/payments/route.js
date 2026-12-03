import { auth, currentUser } from "@clerk/nextjs/server";
import { getQaPixAccess, getQaPixDatabase, isQaPixEnabled } from "@/lib/qaPix";

export async function GET(request) {
  if (!isQaPixEnabled()) return new Response(null, { status: 404 });
  const { userId } = await auth();
  if (!userId) return new Response(null, { status: 401 });

  try {
    if (new URL(request.url).searchParams.get("view") !== "owner") {
      const accessUntil = await getQaPixAccess(userId);
      return Response.json({ plan: accessUntil ? "creator_pro" : null, accessUntil });
    }

    const user = await currentUser();
    if (user?.id !== userId || !["owner", "admin"].includes(user.publicMetadata?.role)) {
      return new Response(null, { status: 403 });
    }
    const database = getQaPixDatabase();
    if (!database) return new Response(null, { status: 503 });
    const { data, error } = await database.from("payment_transactions")
      .select("*").order("paid_at", { ascending: false }).limit(200);
    if (error) return new Response(null, { status: 503 });
    return Response.json({ transactions: data });
  } catch {
    return new Response(null, { status: 503 });
  }
}
