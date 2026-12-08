// Questões completas (com gabarito) para quem apresenta ou edita o quiz.
// O servidor confere o login e se o quiz é do educador, público ou oficial.
// Devolve a lista ou null se não foi possível carregar.
export async function fetchQuizQuestions(quizId) {
  if (!quizId) return null;
  const response = await fetch(`/api/quizzes?quizId=${encodeURIComponent(quizId)}`, { cache: "no-store" }).catch(() => null);
  if (!response?.ok) return null;
  const data = await response.json().catch(() => null);
  return Array.isArray(data?.questions) ? data.questions : null;
}
