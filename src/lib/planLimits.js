/**
 * ============================================================================
 * Plataforma Educacional MenteAfiada
 * Arquivo: src/lib/planLimits.js
 * Objetivo: Fonte única de verdade (Single Source of Truth) para regras de
 * conformidade, cotas e limitações de cada perfil comercial:
 *   - `free` (Explorador Grátis / participant)
 *   - `student_pro` (Aluno Pro)
 *   - `creator_pro` (Professor / Criador Pro)
 *   - `institutional` (Institucional / Manager)
 *   - `owner` (Proprietário / Admin)
 * ============================================================================
 */

export const PLAN_LIMITS = {
  free: {
    key: "free",
    label: "Explorador (Grátis)",
    badgeColor: "slate",
    maxQuizzes: 3,
    maxQuestionsPerQuiz: 10,
    canUseAiGenerator: false,
    maxAiQuestionsPerRequest: 0,
    canImportBulk: false,
    maxPlayersPerRoom: 25,
    // Salas ao vivo criadas no total da conta (o Explorador experimenta com até 3).
    maxLiveRooms: 3,
    // Arena de Questões: o Explorador treina até 10 questões por dia (horário de Brasília).
    practiceDailyLimit: 10,
    canCreateCourses: false,
    maxCourses: 0,
    hasProCoursesAccess: false,
    canAccessManagerPanel: false,
    canAccessOwnerPanel: false,
  },
  student_pro: {
    key: "student_pro",
    label: "Aluno Pro",
    badgeColor: "indigo",
    maxQuizzes: 5,
    maxQuestionsPerQuiz: 25,
    // Gerador com IA só a partir do Educador Pro (decisão de 10/12/2026).
    canUseAiGenerator: false,
    maxAiQuestionsPerRequest: 0,
    canImportBulk: true,
    maxPlayersPerRoom: 25,
    // Salas ao vivo criadas no total da conta, como no Explorador.
    maxLiveRooms: 3,
    practiceDailyLimit: Infinity,
    canCreateCourses: false,
    maxCourses: 0,
    hasProCoursesAccess: true,
    canAccessManagerPanel: false,
    canAccessOwnerPanel: false,
  },
  creator_pro: {
    key: "creator_pro",
    label: "Professor / Criador Pro",
    badgeColor: "purple",
    maxQuizzes: Infinity,
    maxQuestionsPerQuiz: 100,
    canUseAiGenerator: true,
    maxAiQuestionsPerRequest: 30,
    canImportBulk: true,
    maxPlayersPerRoom: 300,
    maxLiveRooms: Infinity,
    practiceDailyLimit: Infinity,
    canCreateCourses: true,
    maxCourses: 20,
    hasProCoursesAccess: true,
    canAccessManagerPanel: false,
    canAccessOwnerPanel: false,
  },
  institutional: {
    key: "institutional",
    label: "Institucional (Gestor)",
    badgeColor: "emerald",
    maxQuizzes: Infinity,
    maxQuestionsPerQuiz: 200,
    canUseAiGenerator: true,
    maxAiQuestionsPerRequest: 40,
    canImportBulk: true,
    maxPlayersPerRoom: 500,
    maxLiveRooms: Infinity,
    practiceDailyLimit: Infinity,
    canCreateCourses: true,
    maxCourses: Infinity,
    hasProCoursesAccess: true,
    canAccessManagerPanel: true,
    canAccessOwnerPanel: false,
  },
  owner: {
    key: "owner",
    label: "Proprietário (Master)",
    badgeColor: "amber",
    maxQuizzes: Infinity,
    maxQuestionsPerQuiz: Infinity,
    canUseAiGenerator: true,
    maxAiQuestionsPerRequest: 50,
    canImportBulk: true,
    maxPlayersPerRoom: Infinity,
    maxLiveRooms: Infinity,
    practiceDailyLimit: Infinity,
    canCreateCourses: true,
    maxCourses: Infinity,
    hasProCoursesAccess: true,
    canAccessManagerPanel: true,
    canAccessOwnerPanel: true,
  },
};

/**
 * Resolve o plano efetivo combinando `role` e `planTier` do Clerk/Supabase.
 * Garante compatibilidade retroativa com perfis antigos (`participant`, `creator`, `admin`).
 */
export function resolveUserPlan(role, planTier) {
  const normalizedRole = String(role || "").toLowerCase().trim();
  const normalizedTier = String(planTier || "").toLowerCase().trim();

  if (
    normalizedRole === "owner" ||
    normalizedRole === "admin" ||
    normalizedTier === "owner"
  ) {
    return PLAN_LIMITS.owner;
  }
  if (normalizedRole === "manager" || normalizedTier === "institutional") {
    return PLAN_LIMITS.institutional;
  }
  if (
    normalizedRole === "creator_pro" ||
    normalizedRole === "creator" ||
    normalizedTier === "creator_pro"
  ) {
    return PLAN_LIMITS.creator_pro;
  }
  if (normalizedRole === "student_pro" || normalizedTier === "student_pro") {
    return PLAN_LIMITS.student_pro;
  }

  return PLAN_LIMITS.free;
}

/**
 * Formata limites numéricos para exibição amigável na UI ("Ilimitado" quando Infinity)
 */
export function formatLimitValue(value) {
  return value === Infinity ? "Ilimitado" : String(value);
}
