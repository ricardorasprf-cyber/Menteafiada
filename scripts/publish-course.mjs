// Publica (ou atualiza) um curso de content/courses no Supabase.
// Uso: node scripts/publish-course.mjs <arquivo .env> content/courses/<curso>.mjs [--prod] [--dry-run]
// - Sem --prod, recusa o banco de produção (icstsnwdxvkcftiqhhai).
// - Idempotente: acha o curso da plataforma pelo título (creator_clerk_id nulo), atualiza os campos e
//   atualiza as aulas pela ordem (lesson_order). Nunca apaga curso nem aula, para não perder progresso de alunos.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";

const PROD_REF = "icstsnwdxvkcftiqhhai";
const [envFile, modulePath, ...flags] = process.argv.slice(2);
if (!envFile || !modulePath) {
  console.error("Uso: node scripts/publish-course.mjs <arquivo .env> <curso.mjs> [--prod] [--dry-run]");
  process.exit(1);
}
process.loadEnvFile(envFile);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const isProd = url.includes(PROD_REF);
if (isProd && !flags.includes("--prod")) {
  console.error("Banco de produção: publique só com --prod e com aprovação do dono.");
  process.exit(1);
}
const dryRun = flags.includes("--dry-run");

const { course, lessons } = await import(pathToFileURL(path.resolve(modulePath)).href);
if (!course?.title || !Array.isArray(lessons) || !lessons.length) throw new Error("Módulo sem course/lessons.");

const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const fields = {
  title: course.title,
  description: course.description,
  category: course.category,
  format: course.format,
  icon: course.icon,
  workload_hours: course.workload_hours,
  is_pro: Boolean(course.is_pro),
  is_published: true,
};

const found = await db.from("courses").select("id").eq("title", course.title).is("creator_clerk_id", null).maybeSingle();
if (found.error) throw found.error;
console.log(`${isProd ? "PRODUÇÃO" : "QA"} · ${found.data ? "atualizar" : "criar"} curso "${course.title}" com ${lessons.length} aulas${dryRun ? " (simulação)" : ""}`);
if (dryRun) process.exit(0);

let courseId = found.data?.id;
if (courseId) {
  const { error } = await db.from("courses").update({ ...fields, updated_at: new Date().toISOString() }).eq("id", courseId);
  if (error) throw error;
} else {
  const { data, error } = await db.from("courses").insert({ ...fields, creator_clerk_id: null }).select("id").single();
  if (error) throw error;
  courseId = data.id;
}

const existing = await db.from("course_lessons").select("id, lesson_order").eq("course_id", courseId);
if (existing.error) throw existing.error;
const byOrder = new Map(existing.data.map((row) => [row.lesson_order, row.id]));
for (const [index, lesson] of lessons.entries()) {
  const row = {
    course_id: courseId,
    lesson_order: index + 1,
    title: lesson.title,
    summary: lesson.summary,
    duration_minutes: lesson.duration_minutes ?? 15,
    video_url: lesson.video_url ?? null,
    material_title: lesson.material_title ?? null,
    material_url: lesson.material_url ?? null,
    is_free_preview: index === 0,
  };
  const id = byOrder.get(index + 1);
  const { error } = id
    ? await db.from("course_lessons").update(row).eq("id", id)
    : await db.from("course_lessons").insert(row);
  if (error) throw error;
  console.log(`  ${id ? "atualizada" : "criada"}: ${index + 1}. ${lesson.title}`);
}
const extra = existing.data.filter((row) => row.lesson_order > lessons.length).length;
if (extra) console.log(`  aviso: ${extra} aula(s) além da ${lessons.length}ª continuam no banco (o script não apaga).`);
console.log(`ok · curso ${courseId}`);
