// Matrícula e conclusão de aulas pelo servidor: o aluno vem da sessão e o acesso Pro é conferido aqui.
import { NextResponse } from "next/server";
import { getRequesterWithPlan, getServiceDatabase } from "@/lib/serverPlan";
import { hasProCourseAccess, isLessonLocked } from "@/lib/courseAccess";
import { findDemoCourse } from "@/lib/demoCourses";

export const dynamic = "force-dynamic";

const UUID = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const fail = (code, status) => NextResponse.json({ error: code }, { status });

async function publishedCourse(db, courseId) {
  if (!UUID.test(courseId || "")) return null;
  const { data, error } = await db.from("courses").select("id, is_pro, is_published").eq("id", courseId).maybeSingle();
  if (error) throw error;
  return data?.is_published ? data : null;
}

async function handle(action, body, requester, db) {
  const userId = requester.userId;
  const proAccess = hasProCourseAccess(requester.user, requester.plan);
  const courseId = typeof body.courseId === "string" ? body.courseId : "";

  switch (action) {
    case "enroll": {
      const demo = findDemoCourse(courseId);
      const course = demo ? null : await publishedCourse(db, courseId);
      if (!demo && !course) return fail("not_found", 404);
      const isPro = demo ? demo.accessLevel === "pro" : Boolean(course.is_pro);
      if (isPro && !proAccess) return fail("pro_required", 403);
      const { error } = await db.from("course_enrollments").upsert(
        { user_clerk_id: userId, course_id: demo ? demo.id : String(course.id) },
        { onConflict: "user_clerk_id,course_id", ignoreDuplicates: true }
      );
      if (error) throw error;
      return NextResponse.json({ enrolled: demo ? demo.id : String(course.id) });
    }
    case "complete_lesson": {
      const course = await publishedCourse(db, courseId);
      if (!course) return fail("not_found", 404);
      const { data: lessons, error } = await db.from("course_lessons").select("id, title, is_free_preview, lesson_order")
        .eq("course_id", course.id).order("lesson_order", { ascending: true });
      if (error) throw error;
      const index = (lessons || []).findIndex((lesson) => String(lesson.id) === String(body.lessonId));
      if (index < 0) return fail("lesson_not_found", 404);
      const lesson = lessons[index];
      if (isLessonLocked(course, lesson, index, proAccess)) return fail("pro_required", 403);
      const { error: saveError } = await db.from("lesson_completions").upsert(
        { user_clerk_id: userId, course_id: String(course.id), lesson_id: String(lesson.id), lesson_title: lesson.title || null },
        { onConflict: "user_clerk_id,lesson_id", ignoreDuplicates: true }
      );
      if (saveError) throw saveError;
      return NextResponse.json({ completed: String(lesson.id) });
    }
    case "complete_demo_lesson": {
      // Curso demonstrativo: só avança para a próxima aula da sequência.
      const demo = findDemoCourse(courseId);
      if (!demo) return fail("not_found", 404);
      if (demo.accessLevel === "pro" && !proAccess) return fail("pro_required", 403);
      const { data: done, error } = await db.from("lesson_completions").select("lesson_id")
        .eq("user_clerk_id", userId).eq("course_id", demo.id);
      if (error) throw error;
      const next = (done || []).length + 1;
      if (next > demo.totalLessons) return NextResponse.json({ completed: null, finished: true });
      // Um segundo clique enviado antes da tela recarregar não pula a aula seguinte.
      if (body.expectedLesson !== undefined && Number(body.expectedLesson) !== next) {
        return NextResponse.json({ completed: null, stale: true });
      }
      const { error: saveError } = await db.from("lesson_completions").upsert(
        { user_clerk_id: userId, course_id: demo.id, lesson_id: `${demo.id}-aula-${next}`, lesson_title: null },
        { onConflict: "user_clerk_id,lesson_id", ignoreDuplicates: true }
      );
      if (saveError) throw saveError;
      return NextResponse.json({ completed: `${demo.id}-aula-${next}` });
    }
    default:
      return fail("invalid_action", 400);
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
    console.error("[Progresso nos cursos] Falha:", body.action, error?.code, error?.message);
    return fail("server_error", 500);
  }
}
