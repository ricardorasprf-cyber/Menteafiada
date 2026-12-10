// Gravações de quizzes e questões pelo servidor: confere o dono, o plano e os dados.
import { NextResponse } from "next/server";
import { getRequesterWithPlan, getServiceDatabase } from "@/lib/serverPlan";
import { cleanQuestion } from "@/lib/quizValidation";

export const dynamic = "force-dynamic";

const UUID = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
// Quiz de exemplo "Conhecimentos Gerais - MenteAfiada": qualquer educador pode apresentá-lo.
const DEMO_QUIZ_ID = "11111111-1111-1111-1111-111111111111";
const QUESTION_COLUMNS = "id, quiz_id, question_text, image_url, options, correct_option, time_seconds, question_order, explanation";
const fail = (code, status, extra = {}) => NextResponse.json({ error: code, ...extra }, { status });
const limitOf = (value) => (value === Infinity ? Number.MAX_SAFE_INTEGER : value);
// Uma batalha dura no máximo uns 25 minutos (5 de entrada + 70 s por questão); a janela
// limita a trava a salas recentes, mesmo que alguma fique sem ser encerrada.
const ARENA_LOCK_WINDOW_MS = 40 * 60 * 1000;

// Quiz oficial sorteado para uma batalha da Arena aberta ou em andamento.
async function inActiveArena(db, quizId) {
  const since = new Date(Date.now() - ARENA_LOCK_WINDOW_MS).toISOString();
  const { count, error } = await db.from("game_rooms").select("id", { count: "exact", head: true })
    .eq("quiz_id", quizId).eq("is_arena", true).in("status", ["waiting", "in_progress"]).gte("created_at", since);
  if (error) throw error;
  return (count || 0) > 0;
}

function cleanTitle(value) {
  const title = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  return title.length >= 1 && title.length <= 200 ? title : null;
}

function cleanCategory(value) {
  const category = typeof value === "string" ? value.trim() : "";
  return category.length >= 1 && category.length <= 80 ? category : "Conhecimentos Gerais";
}

async function ownQuiz(db, requester, quizId) {
  if (!UUID.test(quizId || "")) return { error: fail("invalid_quiz", 400) };
  const { data: quiz, error } = await db.from("quizzes").select("id, created_by, title, category, is_public, is_official").eq("id", quizId).maybeSingle();
  if (error) throw error;
  if (!quiz) return { error: fail("not_found", 404) };
  if (quiz.created_by !== requester.userId && !requester.isOwner) return { error: fail("forbidden", 403) };
  return { quiz };
}

async function countOwnQuizzes(db, userId) {
  const { count, error } = await db.from("quizzes").select("id", { count: "exact", head: true }).eq("created_by", userId);
  if (error) throw error;
  return count || 0;
}

async function insertQuizWithQuestions(db, requester, { title, category, questions }) {
  const { plan, userId } = requester;
  if ((await countOwnQuizzes(db, userId)) >= limitOf(plan.maxQuizzes)) {
    return fail("quiz_limit", 403, { max: plan.maxQuizzes, plan: plan.label });
  }
  if (questions.length > limitOf(plan.maxQuestionsPerQuiz)) {
    return fail("question_limit", 403, { max: plan.maxQuestionsPerQuiz, plan: plan.label });
  }
  const { data: quiz, error } = await db.from("quizzes").insert({
    title, category, created_by: userId, author_name: requester.authorName,
    is_public: false, is_official: false, is_arena_eligible: true,
  }).select().single();
  if (error) throw error;
  let saved = [];
  if (questions.length) {
    const rows = questions.map((q, index) => ({ ...q, quiz_id: quiz.id, question_order: index + 1 }));
    const { data, error: questionsError } = await db.from("questions").insert(rows).select(QUESTION_COLUMNS);
    if (questionsError) {
      await db.from("quizzes").delete().eq("id", quiz.id);
      throw questionsError;
    }
    saved = data.sort((a, b) => a.question_order - b.question_order);
  }
  return NextResponse.json({ quiz, questions: saved });
}

async function handle(action, body, requester, db) {
  switch (action) {
    case "create":
    case "create_with_questions": {
      const title = cleanTitle(body.title);
      if (!title) return fail("invalid_title", 400);
      const raw = action === "create" ? [] : Array.isArray(body.questions) ? body.questions : null;
      if (!raw || (action === "create_with_questions" && raw.length === 0) || raw.length > 500) return fail("invalid_questions", 400);
      const questions = raw.map(cleanQuestion);
      const bad = questions.findIndex((q) => !q);
      if (bad >= 0) return fail("invalid_question", 400, { index: bad });
      return insertQuizWithQuestions(db, requester, { title, category: cleanCategory(body.category), questions });
    }
    case "clone": {
      if (!UUID.test(body.quizId || "")) return fail("invalid_quiz", 400);
      const { data: source } = await db.from("quizzes").select("id, title, category, created_by, is_public, is_official").eq("id", body.quizId).maybeSingle();
      if (!source) return fail("not_found", 404);
      if (!source.is_public && !source.is_official && source.created_by !== requester.userId && !requester.isOwner) return fail("forbidden", 403);
      const { data: sourceQuestions, error } = await db.from("questions").select(QUESTION_COLUMNS).eq("quiz_id", source.id).order("question_order", { ascending: true });
      if (error) throw error;
      const limited = (sourceQuestions || []).slice(0, limitOf(requester.plan.maxQuestionsPerQuiz)).map(cleanQuestion).filter(Boolean);
      const title = cleanTitle(body.title) || cleanTitle(`${source.title} (Cópia)`) || "Cópia";
      return insertQuizWithQuestions(db, requester, { title, category: cleanCategory(source.category), questions: limited });
    }
    case "set_visibility": {
      const { quiz, error } = await ownQuiz(db, requester, body.quizId);
      if (error) return error;
      const { data, error: updateError } = await db.from("quizzes").update({ is_public: Boolean(body.isPublic) }).eq("id", quiz.id).select().single();
      if (updateError) throw updateError;
      return NextResponse.json({ quiz: data });
    }
    case "delete": {
      const { quiz, error } = await ownQuiz(db, requester, body.quizId);
      if (error) return error;
      await db.from("questions").delete().eq("quiz_id", quiz.id);
      const { error: deleteError } = await db.from("quizzes").delete().eq("id", quiz.id);
      if (deleteError) throw deleteError;
      return NextResponse.json({ deleted: quiz.id });
    }
    case "add_question": {
      const { quiz, error } = await ownQuiz(db, requester, body.quizId);
      if (error) return error;
      const question = cleanQuestion(body.question);
      if (!question) return fail("invalid_question", 400);
      const { data: existing, error: countError } = await db.from("questions").select("question_order").eq("quiz_id", quiz.id);
      if (countError) throw countError;
      if ((existing || []).length >= limitOf(requester.plan.maxQuestionsPerQuiz)) {
        return fail("question_limit", 403, { max: requester.plan.maxQuestionsPerQuiz, plan: requester.plan.label });
      }
      const order = Math.max(0, ...(existing || []).map((q) => Number(q.question_order) || 0)) + 1;
      const { data, error: insertError } = await db.from("questions").insert({ ...question, quiz_id: quiz.id, question_order: order }).select(QUESTION_COLUMNS).single();
      if (insertError) throw insertError;
      return NextResponse.json({ question: data });
    }
    case "update_question":
    case "delete_question": {
      if (!UUID.test(body.questionId || "")) return fail("invalid_question", 400);
      const { data: current } = await db.from("questions").select("id, quiz_id").eq("id", body.questionId).maybeSingle();
      if (!current) return fail("not_found", 404);
      const { error } = await ownQuiz(db, requester, current.quiz_id);
      if (error) return error;
      if (action === "delete_question") {
        const { error: deleteError } = await db.from("questions").delete().eq("id", current.id);
        if (deleteError) throw deleteError;
        return NextResponse.json({ deleted: current.id });
      }
      const question = cleanQuestion(body.question);
      if (!question) return fail("invalid_question", 400);
      const { data, error: updateError } = await db.from("questions").update(question).eq("id", current.id).select(QUESTION_COLUMNS).single();
      if (updateError) throw updateError;
      return NextResponse.json({ question: data });
    }
    default:
      return fail("invalid_action", 400);
  }
}

// Questões completas (com gabarito) para quem apresenta ou edita o quiz: o autor, o
// proprietário da plataforma ou qualquer educador logado, se o quiz for público, oficial ou o de exemplo.
export async function GET(request) {
  const requester = await getRequesterWithPlan();
  if (!requester) return fail("unauthenticated", 401);
  const db = getServiceDatabase();
  if (!db) return fail("not_configured", 503);
  const quizId = new URL(request.url).searchParams.get("quizId");
  if (!UUID.test(quizId || "")) return fail("invalid_quiz", 400);
  try {
    const { data: quiz, error } = await db.from("quizzes").select("id, created_by, is_public, is_official").eq("id", quizId).maybeSingle();
    if (error) throw error;
    if (!quiz) return fail("not_found", 404);
    const allowed = quiz.created_by === requester.userId || requester.isOwner || quiz.is_public || quiz.is_official || quiz.id === DEMO_QUIZ_ID;
    if (!allowed) return fail("forbidden", 403);
    // Durante a batalha, o gabarito do quiz sorteado não sai para quem joga.
    if (quiz.is_official && quiz.created_by !== requester.userId && !requester.isOwner && await inActiveArena(db, quiz.id)) {
      return fail("quiz_in_arena", 423);
    }
    const { data, error: questionsError } = await db.from("questions").select(QUESTION_COLUMNS)
      .eq("quiz_id", quiz.id).order("question_order", { ascending: true });
    if (questionsError) throw questionsError;
    return NextResponse.json({ questions: data || [] }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("[Quizzes API] Falha na leitura:", error?.code, error?.message);
    return fail("server_error", 500);
  }
}

export async function POST(request) {
  const requester = await getRequesterWithPlan();
  if (!requester) return fail("unauthenticated", 401);
  const db = getServiceDatabase();
  if (!db) return fail("not_configured", 503);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("invalid_body", 400);
  try {
    return await handle(body.action, body, requester, db);
  } catch (error) {
    console.error("[Quizzes API] Falha:", body.action, error?.code, error?.message);
    return fail("server_error", 500);
  }
}
