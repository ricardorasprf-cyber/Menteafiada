// Questões completas (com gabarito) para quem apresenta ou edita o quiz.
// O servidor confere o login e se o quiz é do educador, público ou oficial; durante uma
// batalha da Arena, o gabarito do quiz oficial sorteado fica fechado (erro "quiz_in_arena").
export async function loadQuizQuestions(quizId) {
  if (!quizId) return { questions: null, error: "invalid_quiz" };
  const response = await fetch(`/api/quizzes?quizId=${encodeURIComponent(quizId)}`, { cache: "no-store" }).catch(() => null);
  const data = response ? await response.json().catch(() => null) : null;
  if (!response?.ok) return { questions: null, error: data?.error || "unavailable" };
  return { questions: Array.isArray(data?.questions) ? data.questions : null, error: null };
}

