// Perguntas de uma partida ao vivo (?sessionId=) ou de uma sala da Arena (?roomId=), sem gabarito.
// Com ?sessionId=&reveal=N, devolve a alternativa certa da questão N só depois que o tempo
// dela acabou (a mesma regra da tela do aluno: answerRevealed).
// Com ?roomId=&reveal=N (Arena), a alternativa certa da questão N sai só depois dos 60 s de
// resposta dela; com ?roomId=&reveal=all, todas saem quando a batalha termina.
import { NextResponse } from "next/server";
import { getServiceDatabase } from "@/lib/serverPlan";
import { answerRevealed } from "@/lib/answerReveal";
import { arenaAnswerClosed } from "@/lib/arenaEngine";
import { PUBLIC_QUESTION_FIELDS, publicQuestion, revealedOption } from "@/lib/questionPrivacy";

export const dynamic = "force-dynamic";

const UUID = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const ID = /^(?:[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}|\d{1,18})$/i;
const noStore = { "Cache-Control": "private, no-store" };
const fail = (code, status) => NextResponse.json({ error: code }, { status, headers: noStore });

// Mesma ordem usada na correção de cada modo: a partida ao vivo ordena só por question_order
// (src/app/api/game/live/route.js); a Arena desempata pelo id.
async function quizQuestions(db, quizId, tieBreakById = false) {
  let query = db.from("questions").select(PUBLIC_QUESTION_FIELDS)
    .eq("quiz_id", quizId).order("question_order", { ascending: true });
  if (tieBreakById) query = query.order("id", { ascending: true });
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function GET(request) {
  const db = getServiceDatabase();
  if (!db) return fail("not_configured", 503);
  const params = new URL(request.url).searchParams;
  const sessionId = params.get("sessionId");
  const roomId = params.get("roomId");
  try {
    if (sessionId) {
      if (!UUID.test(sessionId)) return fail("invalid_session", 400);
      const { data: session, error } = await db.from("game_sessions")
        .select("id, quiz_id, status, time_state, time_left, current_question_index").eq("id", sessionId).maybeSingle();
      if (error) throw error;
      if (!session) return fail("not_found", 404);
      if (!session.quiz_id) return NextResponse.json({ quizId: null, questions: [] }, { headers: noStore });

      if (params.has("reveal")) {
        const index = Number(params.get("reveal"));
        if (!Number.isInteger(index) || index < 0) return fail("invalid_question", 400);
        if (!answerRevealed(session) || Number(session.current_question_index || 0) !== index) {
          return fail("not_revealed", 403);
        }
        const questions = await quizQuestions(db, session.quiz_id);
        if (!questions[index]) return fail("not_found", 404);
        return NextResponse.json({ questionIndex: index, correctOption: revealedOption(questions[index]) }, { headers: noStore });
      }

      const questions = await quizQuestions(db, session.quiz_id);
      return NextResponse.json({ quizId: session.quiz_id, questions: questions.map(publicQuestion) }, { headers: noStore });
    }

    if (roomId) {
      if (!ID.test(roomId)) return fail("invalid_room", 400);
      const { data: room, error } = await db.from("game_rooms")
        .select("id, quiz_id, is_arena, status, current_question_index, question_started_at").eq("id", roomId).maybeSingle();
      if (error) throw error;
      if (!room) return fail("not_found", 404);
      if (!room.quiz_id) return NextResponse.json({ quizId: null, questions: [] }, { headers: noStore });
      const questions = await quizQuestions(db, room.quiz_id, true);

      if (params.has("reveal")) {
        if (!room.is_arena) return fail("not_revealed", 403);
        const finished = ["finished", "FINALIZADO"].includes(room.status);
        if (params.get("reveal") === "all") {
          if (!finished) return fail("not_revealed", 403);
          return NextResponse.json({ correctOptions: questions.map(revealedOption) }, { headers: noStore });
        }
        const index = Number(params.get("reveal"));
        if (!Number.isInteger(index) || index < 0) return fail("invalid_question", 400);
        const current = Number(room.current_question_index || 0);
        const closed = finished || index < current ||
          (index === current && room.status === "in_progress" && arenaAnswerClosed(room));
        if (!closed) return fail("not_revealed", 403);
        if (!questions[index]) return fail("not_found", 404);
        return NextResponse.json({ questionIndex: index, correctOption: revealedOption(questions[index]) }, { headers: noStore });
      }

      return NextResponse.json({ quizId: room.quiz_id, questions: questions.map(publicQuestion) }, { headers: noStore });
    }

    return fail("missing_target", 400);
  } catch (error) {
    console.error("[Perguntas] Falha:", error?.code, error?.message);
    return fail("server_error", 500);
  }
}
