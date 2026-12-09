// Partidas ao vivo (salas com PIN do apresentador): todas as gravações passam por aqui.
// Apresentador: precisa estar logado e ser o dono da sala (ou o proprietário da plataforma).
// Jogador: pode ser convidado; recebe ao entrar uma credencial ligada ao seu jogador.
import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getRequesterWithPlan, getServiceDatabase } from "@/lib/serverPlan";
import { LIVE_DEMO_QUESTION, gradeAnswer, livePoints } from "@/lib/liveGrading";

export const dynamic = "force-dynamic";

const UUID = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const DEMO_QUIZ_ID = "11111111-1111-1111-1111-111111111111";
const STATUSES = ["AGUARDANDO", "EM_ANDAMENTO", "FINALIZADO"];
const TIME_STATES = ["RODANDO", "PAUSADO"];
const TOKEN_HEADER = "x-live-player-token";

const reply = (data, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
const fail = (code, status) => reply({ error: code }, status);
const isInt = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

function playerToken(playerId) {
  return createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY).update(`live-player:${playerId}`).digest("hex");
}

function validToken(playerId, token) {
  if (!UUID.test(playerId || "") || typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return false;
  return timingSafeEqual(Buffer.from(playerToken(playerId), "hex"), Buffer.from(token, "hex"));
}

function cleanName(value) {
  const name = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  return name.length >= 1 && name.length <= 40 ? name : null;
}

async function isPlatformOwner() {
  const user = await currentUser();
  const role = String(user?.publicMetadata?.role || "");
  return role === "owner" || role === "admin";
}

async function loadSession(db, sessionId) {
  if (!UUID.test(sessionId || "")) return null;
  const { data, error } = await db.from("game_sessions").select("*").eq("id", sessionId).maybeSingle();
  if (error) throw error;
  return data;
}

// Sala do apresentador logado; o proprietário da plataforma pode agir em qualquer sala.
async function hostSession(db, userId, sessionId) {
  const session = await loadSession(db, sessionId);
  if (!session) return { error: fail("not_found", 404) };
  if (session.host_id !== userId && !(await isPlatformOwner())) return { error: fail("forbidden", 403) };
  return { session };
}

async function validQuizId(db, quizId) {
  if (!quizId) return { quizId: null };
  if (!UUID.test(quizId)) return { error: fail("invalid_quiz", 400) };
  const { data, error } = await db.from("quizzes").select("id").eq("id", quizId).maybeSingle();
  if (error) throw error;
  if (data) return { quizId: data.id };
  // Quiz de exemplo sem cadastro no banco: sala de demonstração com a pergunta embutida.
  return quizId === DEMO_QUIZ_ID ? { quizId: null } : { error: fail("invalid_quiz", 400) };
}

const initialTime = (value) => (isInt(Number(value), 1, 3600) ? Number(value) : 15);

// Salas já criadas pela conta e o limite do plano (Explorador: 3 no total; dono da plataforma sem limite).
// Se a consulta do plano falhou, não limita: melhor deixar criar do que bloquear quem pagou.
async function roomQuota(db, userId) {
  const requester = await getRequesterWithPlan();
  const limit = requester?.isOwner || requester?.plan?.lookupFailed ? Infinity : requester?.plan?.maxLiveRooms ?? Infinity;
  if (limit === Infinity) return { used: null, max: null, reached: false };
  const { count, error } = await db.from("game_sessions").select("id", { count: "exact", head: true }).eq("host_id", userId);
  if (error) throw error;
  return { used: count ?? 0, max: limit, reached: (count ?? 0) >= limit, plan: requester.plan.label };
}

async function handleHost(action, body, userId, db) {
  switch (action) {
    case "room_quota":
      return reply(await roomQuota(db, userId));
    case "create_session": {
      const quota = await roomQuota(db, userId);
      if (quota.reached) return reply({ error: "room_limit", max: quota.max, used: quota.used, plan: quota.plan }, 403);
      const { quizId, error } = await validQuizId(db, body.quizId);
      if (error) return error;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const pin = String(100000 + Math.floor(Math.random() * 900000));
        const { data, error: insertError } = await db.from("game_sessions").insert({
          pin, quiz_id: quizId, host_id: userId, status: "AGUARDANDO",
          time_left: initialTime(body.timeLeft), time_state: "PAUSADO", is_public: Boolean(body.isPublic),
        }).select().single();
        if (!insertError) {
          // Pedidos simultâneos passam juntos pela contagem: reconta e desfaz a sala que excedeu o limite.
          if (quota.max) {
            const after = await roomQuota(db, userId);
            if (after.max && after.used > after.max) {
              await db.from("game_sessions").delete().eq("id", data.id);
              return reply({ error: "room_limit", max: after.max, used: after.max, plan: after.plan }, 403);
            }
          }
          return reply({ session: data });
        }
        if (insertError.code !== "23505") throw insertError;
      }
      return fail("pin_unavailable", 503);
    }
    case "update_session": {
      const { session, error } = await hostSession(db, userId, body.sessionId);
      if (error) return error;
      const patch = {};
      const input = body.patch && typeof body.patch === "object" ? body.patch : {};
      if ("status" in input) patch.status = input.status;
      if ("time_state" in input) patch.time_state = input.time_state;
      if ("current_question_index" in input) patch.current_question_index = input.current_question_index;
      if ("time_left" in input) patch.time_left = input.time_left;
      if (
        Object.keys(patch).length === 0 ||
        ("status" in patch && !STATUSES.includes(patch.status)) ||
        ("time_state" in patch && !TIME_STATES.includes(patch.time_state)) ||
        ("current_question_index" in patch && !isInt(patch.current_question_index, 0, 1000)) ||
        ("time_left" in patch && !isInt(patch.time_left, 0, 3600))
      ) return fail("invalid_patch", 400);
      const { data, error: updateError } = await db.from("game_sessions").update(patch).eq("id", session.id).select().single();
      if (updateError) throw updateError;
      return reply({ session: data });
    }
    case "next_quiz": {
      const { session, error } = await hostSession(db, userId, body.sessionId);
      if (error) return error;
      const { quizId, error: quizError } = await validQuizId(db, body.quizId);
      if (quizError) return quizError;
      const { error: answersError } = await db.from("player_answers").delete().eq("session_id", session.id);
      if (answersError) throw answersError;
      if (body.resetScores) {
        const { error: resetError } = await db.from("game_players").update({ score: 0 }).eq("session_id", session.id);
        if (resetError) throw resetError;
      }
      const { data, error: updateError } = await db.from("game_sessions").update({
        quiz_id: quizId, status: "EM_ANDAMENTO", current_question_index: 0,
        time_left: initialTime(body.timeLeft), time_state: "PAUSADO",
      }).eq("id", session.id).select().single();
      if (updateError) throw updateError;
      return reply({ session: data });
    }
    case "kick_players": {
      const { session, error } = await hostSession(db, userId, body.sessionId);
      if (error) return error;
      const ids = Array.isArray(body.playerIds) ? body.playerIds : [];
      if (ids.length === 0 || ids.length > 500 || !ids.every((id) => UUID.test(id || ""))) return fail("invalid_players", 400);
      const { data, error: deleteError } = await db.from("game_players").delete().eq("session_id", session.id).in("id", ids).select("id");
      if (deleteError) throw deleteError;
      return reply({ removed: (data || []).map((p) => p.id) });
    }
    default:
      return null;
  }
}

async function handleOwner(action, body, db) {
  if (!["admin_close_session", "admin_delete_session", "admin_purge", "admin_retention"].includes(action)) return null;
  if (!(await isPlatformOwner())) return fail("forbidden", 403);
  if (action === "admin_retention") {
    const days = Number(body.days);
    if (typeof body.enabled !== "boolean" || !isInt(days, 1, 3650)) return fail("invalid_settings", 400);
    const { error } = await db.from("system_settings").upsert(
      { key: "retention_policy", value: { enabled: body.enabled, days }, updated_at: new Date().toISOString() },
      { onConflict: "key" }
    );
    if (error) throw error;
    return reply({ ok: true });
  }
  if (action === "admin_purge") {
    const days = Number(body.days);
    if (!isInt(days, 1, 3650)) return fail("invalid_days", 400);
    const { data, error } = await db.rpc("purge_legacy_sessions", { days_old: days });
    if (error) throw error;
    return reply({ count: Number(data) || 0 });
  }
  const session = await loadSession(db, body.sessionId);
  if (!session) return fail("not_found", 404);
  const query = action === "admin_close_session"
    ? db.from("game_sessions").update({ status: "FINALIZADO", time_state: "PAUSADO" }).eq("id", session.id)
    : db.from("game_sessions").delete().eq("id", session.id);
  const { error } = await query;
  if (error) throw error;
  return reply({ ok: true });
}

async function join(body, request, userId, db) {
  const playerName = cleanName(body.playerName);
  if (!playerName) return fail("invalid_name", 400);
  const session = await loadSession(db, body.sessionId);
  if (!session) return fail("not_found", 404);
  if (session.status === "FINALIZADO") return fail("finished", 409);

  const find = async (column, value) => {
    const { data, error } = await db.from("game_players").select("*").eq("session_id", session.id).eq(column, value).maybeSingle();
    if (error) throw error;
    return data;
  };
  let player = null;
  if (userId) player = await find("clerk_id", userId);
  if (!player && validToken(body.playerId, request.headers.get(TOKEN_HEADER))) player = await find("id", body.playerId);
  if (!player) {
    const pattern = playerName.replace(/[\\%_]/g, (c) => `\\${c}`);
    const { data: byName, error } = await db.from("game_players").select("*").eq("session_id", session.id).ilike("player_name", pattern).limit(1).maybeSingle();
    if (error) throw error;
    if (byName) {
      // Um apelido de convidado pode ser retomado; o de uma conta, só pela própria conta.
      if (byName.clerk_id && byName.clerk_id !== userId) return fail("name_taken", 409);
      player = byName;
    }
  }
  if (!player) {
    const { data, error } = await db.from("game_players").insert({
      session_id: session.id, player_name: playerName, clerk_id: userId || null,
    }).select().single();
    if (error) throw error;
    player = data;
  }
  return reply({ player, token: playerToken(player.id) });
}

async function answer(body, request, db) {
  if (!validToken(body.playerId, request.headers.get(TOKEN_HEADER))) return fail("invalid_player", 401);
  const { data: player, error: playerError } = await db.from("game_players").select("id, session_id, score, correct_answers").eq("id", body.playerId).maybeSingle();
  if (playerError) throw playerError;
  if (!player?.session_id) return fail("invalid_player", 401);
  const session = await loadSession(db, player.session_id);
  const questionIndex = Number(body.questionIndex);
  if (!session || session.status !== "EM_ANDAMENTO" || Number(session.current_question_index || 0) !== questionIndex) {
    return fail("question_closed", 409);
  }

  let question = null;
  if (!session.quiz_id) {
    question = questionIndex === 0 ? LIVE_DEMO_QUESTION : null;
  } else {
    const { data, error } = await db.from("questions").select("options, correct_option, time_seconds")
      .eq("quiz_id", session.quiz_id).order("question_order", { ascending: true }).range(questionIndex, questionIndex);
    if (error) throw error;
    question = data?.[0] || null;
  }
  if (!question) return fail("question_closed", 409);

  const graded = gradeAnswer(question, body);
  if (!graded) return fail("invalid_answer", 400);
  const timeSeconds = Number(question.time_seconds) || 15;
  const timeLeft = Math.min(timeSeconds, Math.max(0, Math.floor(Number(body.timeLeft) || 0)));
  const scoreGained = livePoints(graded.isCorrect, timeLeft, timeSeconds);

  const { error: insertError } = await db.from("player_answers").insert({
    session_id: session.id, player_id: player.id, question_index: questionIndex,
    selected_option: graded.selectedOption, is_correct: graded.isCorrect, time_left: timeLeft, score_gained: scoreGained,
  });
  if (insertError) {
    if (insertError.code === "23505") return fail("already_answered", 409);
    throw insertError;
  }

  let score = Number(player.score) || 0;
  if (scoreGained > 0) {
    // Relê a pontuação logo antes de somar, para não perder pontos de outra resposta recente.
    const { data: fresh } = await db.from("game_players").select("score, correct_answers").eq("id", player.id).maybeSingle();
    score = (Number(fresh?.score) || 0) + scoreGained;
    const { error: scoreError } = await db.from("game_players")
      .update({ score, correct_answers: (Number(fresh?.correct_answers) || 0) + 1 }).eq("id", player.id);
    if (scoreError) throw scoreError;
  }
  return reply({ isCorrect: graded.isCorrect, scoreGained, score });
}

export async function POST(request) {
  const db = getServiceDatabase();
  if (!db) return fail("not_configured", 503);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("invalid_body", 400);
  const { action } = body;
  try {
    const { userId } = await auth();
    if (action === "join") return await join(body, request, userId, db);
    if (action === "answer") return await answer(body, request, db);
    if (!userId) return fail("unauthenticated", 401);
    return (await handleHost(action, body, userId, db))
      || (await handleOwner(action, body, db))
      || fail("invalid_action", 400);
  } catch (error) {
    console.error("[Partida ao vivo] Falha:", action, error?.code, error?.message);
    return fail("server_error", 500);
  }
}
