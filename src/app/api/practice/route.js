// Arena de Questões: temas, próxima questão (sem gabarito) e correção no servidor.
// Só entram questões de múltipla escolha e verdadeiro/falso dos quizzes oficiais.
import { NextResponse } from "next/server";
import { getRequesterWithPlan, getServiceDatabase } from "@/lib/serverPlan";
import { gradeAnswer } from "@/lib/liveGrading";
import { publicQuestion, revealedOption } from "@/lib/questionPrivacy";
import {
  PRACTICE_MODES,
  brasiliaDayStart,
  buildThemes,
  candidateQuestions,
  isPracticeQuestion,
  latestAnswers,
  parseExcludeList,
  pickQuestion,
  practiceCategory,
  practiceDailyLimit,
  practiceQuota,
  summarizeAnswers,
} from "@/lib/practice";

export const dynamic = "force-dynamic";

const UUID = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const NO_STORE = { "Cache-Control": "private, no-store" };
const fail = (code, status, extra = {}) => NextResponse.json({ error: code, ...extra }, { status, headers: NO_STORE });
const ok = (body) => NextResponse.json(body, { headers: NO_STORE });

async function officialQuestions(db) {
  const { data: quizzes, error } = await db.from("quizzes").select("id, title, category").eq("is_official", true);
  if (error) throw error;
  if (!quizzes?.length) return [];
  const byId = new Map(quizzes.map((quiz) => [quiz.id, quiz]));
  const { data: questions, error: questionsError } = await db
    .from("questions")
    .select("id, quiz_id, question_text, image_url, options, time_seconds, question_order")
    .in("quiz_id", [...byId.keys()]);
  if (questionsError) throw questionsError;
  return (questions || []).filter(isPracticeQuestion).map((question) => {
    const quiz = byId.get(question.quiz_id);
    return { ...question, category: practiceCategory(quiz), quizTitle: quiz?.title || "" };
  });
}

async function userAnswers(db, userId) {
  const { data, error } = await db
    .from("practice_answers")
    .select("question_id, is_correct, answered_at")
    .eq("clerk_id", userId)
    .order("answered_at", { ascending: false })
    .limit(10000);
  if (error) throw error;
  return data || [];
}

async function answeredToday(db, userId) {
  const { count, error } = await db
    .from("practice_answers")
    .select("id", { count: "exact", head: true })
    .eq("clerk_id", userId)
    .gte("answered_at", brasiliaDayStart().toISOString());
  if (error) throw error;
  return count || 0;
}

export async function GET(request) {
  const requester = await getRequesterWithPlan();
  if (!requester) return fail("unauthenticated", 401);
  const db = getServiceDatabase();
  if (!db) return fail("not_configured", 503);
  const params = new URL(request.url).searchParams;
  const category = params.get("category");
  const mode = params.get("mode") || "new";
  if (category !== null && (!category.trim() || category.length > 120)) return fail("invalid_category", 400);
  if (!PRACTICE_MODES.includes(mode)) return fail("invalid_mode", 400);
  try {
    const [questions, answers] = await Promise.all([officialQuestions(db), userAnswers(db, requester.userId)]);
    const latest = latestAnswers(answers);
    const stats = summarizeAnswers(answers, brasiliaDayStart());
    const quota = practiceQuota(requester.plan, stats.today);
    const base = { plan: requester.plan.key, quota, stats, themes: buildThemes(questions, latest) };
    if (category === null) return ok(base);

    const inTheme = questions.filter((question) => question.category === category);
    if (!inTheme.length) return fail("unknown_category", 404);
    if (quota.remaining === 0) return ok({ ...base, limitReached: true });
    const candidates = candidateQuestions(inTheme, latest, mode, parseExcludeList(params.get("exclude")));
    const next = pickQuestion(candidates, latest, mode);
    if (!next) return ok({ ...base, done: true });
    return ok({ ...base, left: candidates.length, question: { ...publicQuestion(next), quiz_title: next.quizTitle, category } });
  } catch (error) {
    console.error("[Arena de Questões] Falha na leitura:", error?.code, error?.message);
    return fail("server_error", 500);
  }
}

export async function POST(request) {
  const requester = await getRequesterWithPlan();
  if (!requester) return fail("unauthenticated", 401);
  const db = getServiceDatabase();
  if (!db) return fail("not_configured", 503);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || !UUID.test(body.questionId || "")) return fail("invalid_question", 400);
  try {
    const daily = practiceDailyLimit(requester.plan);
    const used = daily === Infinity ? 0 : await answeredToday(db, requester.userId);
    if (used >= daily) return fail("daily_limit", 429, { quota: practiceQuota(requester.plan, used) });

    const { data: question, error } = await db
      .from("questions")
      .select("id, quiz_id, question_text, options, correct_option, explanation")
      .eq("id", body.questionId)
      .maybeSingle();
    if (error) throw error;
    if (!question) return fail("not_found", 404);
    const { data: quiz, error: quizError } = await db.from("quizzes").select("id, category, is_official").eq("id", question.quiz_id).maybeSingle();
    if (quizError) throw quizError;
    if (!quiz?.is_official || !isPracticeQuestion(question)) return fail("not_found", 404);

    const grade = gradeAnswer(question, { option: body.option });
    if (!grade) return fail("invalid_answer", 400);
    const { error: insertError } = await db.from("practice_answers").insert({
      clerk_id: requester.userId,
      question_id: question.id,
      category: practiceCategory(quiz),
      is_correct: grade.isCorrect,
    });
    if (insertError) throw insertError;

    return ok({
      isCorrect: grade.isCorrect,
      selectedOption: grade.selectedOption,
      correctOption: revealedOption(question),
      explanation: question.explanation || null,
      quota: practiceQuota(requester.plan, daily === Infinity ? 0 : used + 1),
    });
  } catch (error) {
    console.error("[Arena de Questões] Falha na resposta:", error?.code, error?.message);
    return fail("server_error", 500);
  }
}
