// Conquistas do usuário logado: avalia as regras no servidor, concede as novas e devolve a coleção.
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getServiceDatabase } from "@/lib/serverPlan";
import { evaluateAndUnlockBadges } from "@/lib/badgeEvaluator";

export const dynamic = "force-dynamic";

export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const db = getServiceDatabase();
  if (!db) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const badges = await evaluateAndUnlockBadges(db, userId);
  return NextResponse.json({ badges }, { headers: { "Cache-Control": "no-store" } });
}
