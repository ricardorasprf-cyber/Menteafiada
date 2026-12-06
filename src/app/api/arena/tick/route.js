// Avança a sala da Arena pelo relógio. Chamado pelos jogadores na sala por PIN,
// substitui o agendamento por minuto que a Vercel não executa.
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { advanceArenaRoom, arenaStartsAt } from "@/lib/arenaEngine";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const pin = new URL(req.url).searchParams.get("pin");
  if (!/^\d{6}$/.test(pin || "")) {
    return NextResponse.json({ error: "invalid_pin" }, { status: 400 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "not_configured" }, { status: 500 });

  const supabase = createClient(url, key);
  const { data: room } = await supabase
    .from("game_rooms")
    .select("id, pin, quiz_id, title, status, is_arena, current_question_index, question_started_at, created_at")
    .eq("pin", pin)
    .eq("is_arena", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!room) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const updated = await advanceArenaRoom(supabase, room);
  return NextResponse.json({ room: updated, startsAt: arenaStartsAt(room).toISOString(), now: new Date().toISOString() });
}
