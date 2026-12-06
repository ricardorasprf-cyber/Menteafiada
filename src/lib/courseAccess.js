// Regras de acesso aos cursos, as mesmas da tela, avaliadas no servidor.
// No servidor só vale o publicMetadata do Clerk (o unsafeMetadata pode ser editado pelo próprio usuário).
const PRO_ROLES = ["owner", "admin", "manager", "creator_pro", "student_pro"];
const PRO_TIERS = ["student_pro", "creator_pro", "institutional"];

export function hasProCourseAccess(user, plan) {
  const role = user?.publicMetadata?.role;
  const tier = user?.publicMetadata?.plan_tier;
  return Boolean(plan?.hasProCoursesAccess) || PRO_ROLES.includes(role) || PRO_TIERS.includes(tier);
}

// A primeira aula e as de prévia gratuita ficam abertas em curso Pro.
export function isLessonLocked(course, lesson, lessonIndex, proAccess) {
  return Boolean(course?.is_pro) && !proAccess && !lesson?.is_free_preview && lessonIndex > 0;
}
