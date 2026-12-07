// Resumo da central do jogador (/dashboard): ranking da temporada da Arena, batalhas,
// próxima rodada oficial, salas públicas abertas e últimas partidas ao vivo.
// Só leitura, com a chave de serviço; cada bloco falha sozinho sem derrubar os outros.
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getServiceDatabase } from "@/lib/serverPlan";
import { arenaSeasonCode } from "@/lib/arenaEngine";
import { nextArenaBattle, rankingPosition } from "@/lib/playerHub";

export const dynamic = "force-dynamic";

const PUBLIC_ROOM_WINDOW_MS = 12 * 60 * 60 * 1000;

export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const db = getServiceDatabase();
  if (!db) return NextResponse.json({ error: "not_configured" }, { status: 503 });

  const now = new Date();
  const season = arenaSeasonCode(now);
  const [mine, players, history, live, rooms] = await Promise.all([
    db.from("arena_monthly_rankings").select("monthly_score")
      .eq("season_code", season).eq("clerk_id", userId).maybeSingle(),
    db.from("arena_monthly_rankings").select("clerk_id", { count: "exact", head: true })
      .eq("season_code", season).gt("monthly_score", 0),
    db.from("arena_participants_history").select("pin, quiz_title, score, final_rank, is_podium, participated_at")
      .eq("clerk_id", userId).order("participated_at", { ascending: false }).limit(200),
    db.from("game_players").select("score, correct_answers, joined_at, game_sessions(pin, quizzes(title))")
      .eq("clerk_id", userId).not("session_id", "is", null)
      .order("joined_at", { ascending: false }).limit(5),
    db.from("game_sessions").select("id, pin, status, created_at, quizzes(title, category), game_players(count)")
      .eq("is_public", true).in("status", ["AGUARDANDO", "EM_ANDAMENTO"])
      .gte("created_at", new Date(now.getTime() - PUBLIC_ROOM_WINDOW_MS).toISOString())
      .order("created_at", { ascending: false }).limit(6),
  ]);

  const score = mine.error ? 0 : mine.data?.monthly_score ?? 0;
  let position = null;
  if (score > 0) {
    const higher = await db.from("arena_monthly_rankings").select("clerk_id", { count: "exact", head: true })
      .eq("season_code", season).gt("monthly_score", score);
    position = higher.error ? null : rankingPosition(score, higher.count);
  }

  const battles = history.error ? [] : history.data;
  for (const [name, result] of Object.entries({ mine, players, history, live, rooms })) {
    if (result.error) console.error(`[Central do jogador] ${name}:`, result.error.message);
  }

  return NextResponse.json({
    season,
    nextBattleAt: nextArenaBattle(now)?.toISOString() ?? null,
    ranking: { score, position, players: players.error ? null : players.count ?? 0 },
    arena: {
      battles: battles.length,
      podiums: battles.filter((battle) => battle.is_podium).length,
      recent: battles.slice(0, 3),
    },
    liveGames: live.error ? [] : live.data.map((game) => ({
      pin: game.game_sessions?.pin ?? null,
      title: game.game_sessions?.quizzes?.title ?? null,
      score: game.score ?? 0,
      correct: game.correct_answers ?? 0,
      joinedAt: game.joined_at,
    })),
    publicRooms: rooms.error ? [] : rooms.data.map((room) => ({
      id: room.id,
      pin: room.pin,
      status: room.status,
      title: room.quizzes?.title ?? null,
      category: room.quizzes?.category ?? null,
      players: room.game_players?.[0]?.count ?? 0,
    })),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
