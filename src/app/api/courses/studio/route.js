import { currentUser } from "@clerk/nextjs/server";
import { createClient } from "@supabase/supabase-js";
import { resolveUserPlan } from "@/lib/planLimits";
import { getInstitutionalEducatorAccess, getPixEntitlement } from "@/lib/pixCheckout";
import { getTrialAccess } from "@/lib/trials";

function database() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const uuid = (value) => typeof value === "string" &&
  /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);

async function authorize(db, user, courseId, lessonId, ownerOnly) {
  if (!uuid(courseId) || (lessonId != null && !uuid(lessonId))) return 400;
  const { data: course, error } = await db.from("courses")
    .select("creator_clerk_id").eq("id", courseId).maybeSingle();
  if (error) throw error;
  if (!course || (course.creator_clerk_id !== user.id &&
      (ownerOnly || !["owner", "admin"].includes(user.publicMetadata?.role)))) return 404;
  if (lessonId == null) return 200;
  const { data: lesson, error: lessonError } = await db.from("course_lessons").select("id")
    .eq("course_id", courseId).eq("id", lessonId).maybeSingle();
  if (lessonError) throw lessonError;
  return lesson ? 200 : 404;
}

function courseFields(input) {
  return {
    title: input.title.trim(), description: input.description,
    category: input.category, format: input.format, icon: input.icon,
    workload_hours: input.workload_hours, is_pro: input.is_pro === true,
    is_published: true,
  };
}

export async function GET(request) {
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401 });
  const courseId = new URL(request.url).searchParams.get("courseId");
  try {
    const db = database();
    const status = await authorize(db, user, courseId, null, true);
    if (status !== 200) return new Response(null, { status });
    const { data, error } = await db.from("course_translations").select("*").eq("course_id", courseId);
    if (error) throw error;
    return Response.json({ translations: data });
  } catch {
    return new Response(null, { status: 503 });
  }
}

export async function POST(request) {
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!["create_course", "create_lesson", "delete_course", "delete_lesson", "translation"].includes(body?.action)) {
    return new Response(null, { status: 400 });
  }
  const { action, courseId, lessonId, input } = body;

  try {
    const db = database();
    if (action === "create_course") {
      const { role, plan_tier: tier } = user.publicMetadata ?? {};
      let plan = resolveUserPlan(role, tier);
      if (plan.maxCourses === 0) {
        const access = await getPixEntitlement(user.id);
        if (access) plan = resolveUserPlan(role, access.plan_id === "manager" ? "institutional" : access.plan_id);
        else if (await getInstitutionalEducatorAccess(user.id)) plan = resolveUserPlan(role, "creator_pro");
        else if (await getTrialAccess(db, user.id)) plan = resolveUserPlan(role, "creator_pro");
      }
      if (!plan.maxCourses) return new Response(null, { status: 403 });
      if (typeof input?.title !== "string" || !input.title.trim()) return new Response(null, { status: 400 });
      const { count, error: countError } = await db.from("courses").select("id", { count: "exact", head: true })
        .eq("creator_clerk_id", user.id);
      if (countError) throw countError;
      if (count >= plan.maxCourses) return new Response(null, { status: 409 });
      const { data, error } = await db.from("courses").insert({
        ...courseFields(input), creator_clerk_id: user.id,
      }).select("*").single();
      if (error) throw error;
      return Response.json({ data });
    }

    const status = await authorize(db, user, courseId, lessonId, action === "translation");
    if (status !== 200) return new Response(null, { status });
    if (action === "translation") {
      const { locale, title, body: translatedBody, publish } = input ?? {};
      if (!["en", "es", "fr"].includes(locale) || typeof title !== "string" ||
          !title.trim() || title.trim().length > 200 ||
          typeof translatedBody !== "string" || translatedBody.length > 10000) {
        return new Response(null, { status: 400 });
      }
      const draft = { course_id: courseId, lesson_id: lessonId ?? null, locale, title: title.trim(),
        body: translatedBody.trim(), published: false };
      const rows = publish === true ? [draft, { ...draft, published: true }] : [draft];
      const { error } = await db.from("course_translations").upsert(rows, {
        onConflict: "course_id,lesson_id,locale,published",
      });
      if (error) throw error;
      return Response.json({ translations: rows });
    }

    if (action === "create_lesson") {
      if (typeof input?.title !== "string" || !input.title.trim()) return new Response(null, { status: 400 });
      const { data, error } = await db.from("course_lessons").insert({
        course_id: courseId, title: input.title.trim(), summary: input.summary,
        lesson_order: input.lesson_order, video_url: input.video_url,
        material_title: input.material_title, material_url: input.material_url,
        duration_minutes: input.duration_minutes, is_free_preview: input.is_free_preview === true,
      }).select("*").single();
      if (error) throw error;
      return Response.json({ data });
    }

    if (action === "delete_lesson" && !lessonId) return new Response(null, { status: 400 });
    const result = action === "delete_course"
      ? await db.from("courses").delete().eq("id", courseId)
      : await db.from("course_lessons").delete().eq("course_id", courseId).eq("id", lessonId);
    if (result.error) throw result.error;
    return Response.json({ deleted: true });
  } catch {
    return new Response(null, { status: 503 });
  }
}
