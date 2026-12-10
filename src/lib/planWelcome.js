// Página de boas-vindas depois do pagamento (/planos/bem-vindo): o que cada plano libera.
// Os itens repetem os cartões de /planos (conferido em tests/unit/plan-welcome.test.mjs).

export const WELCOME_PLANS = {
  student_pro: {
    name: "role_student_pro",
    icon: "🎓",
    features: [
      "plans_feature_all_free",
      "plans_feature_videos",
      "plans_feature_downloads",
      "plans_feature_practice",
      "plans_feature_certificates",
      "plans_feature_vip",
    ],
    actions: [
      { href: "/dashboard", label: "plans_welcome_go_hub", primary: true },
      { href: "/dashboard/courses", label: "plans_welcome_go_courses" },
    ],
  },
  creator_pro: {
    name: "role_educator_pro",
    icon: "🚀",
    features: [
      "plans_feature_unlimited_quiz",
      "plans_feature_300",
      "plans_feature_ai",
      "plans_feature_reports",
      "plans_feature_publish",
      "plans_feature_room_style",
    ],
    actions: [
      { href: "/dashboard/quizzes", label: "plans_welcome_go_quizzes", primary: true },
      { href: "/dashboard", label: "plans_welcome_go_hub" },
    ],
  },
  institutional: {
    name: "owner_institutional",
    icon: "🏫",
    features: [
      "plans_feature_manager",
      "plans_feature_licenses",
      "plans_feature_500",
      "plans_feature_private_content",
      "plans_feature_class_reports",
      "plans_feature_support",
    ],
    actions: [
      { href: "/dashboard/manager", label: "plans_welcome_go_manager", primary: true },
      { href: "/dashboard", label: "plans_welcome_go_hub" },
    ],
  },
};

// O plano da cobrança paga: "manager" é o Institucional.
export function welcomePlanKey(planId) {
  const key = planId === "manager" ? "institutional" : planId;
  return Object.hasOwn(WELCOME_PLANS, key) ? key : null;
}
