// Arena de Questões: treino por tema com as questões dos quizzes oficiais.
// Regras puras (sem banco), usadas por /api/practice e pelos testes.
import { parseQuestionOptions } from "./liveGrading.js";

export const PRACTICE_MODES = ["new", "errors", "all"];
export const DEFAULT_PRACTICE_CATEGORY = "Conhecimentos Gerais";
const BRASILIA_OFFSET_MS = 3 * 60 * 60 * 1000; // UTC-3, sem horário de verão.
const DAY_MS = 24 * 60 * 60 * 1000;

// Início do dia corrente no horário de Brasília, como instante UTC.
export function brasiliaDayStart(now = new Date()) {
  const local = now.getTime() - BRASILIA_OFFSET_MS;
  return new Date(Math.floor(local / DAY_MS) * DAY_MS + BRASILIA_OFFSET_MS);
}

export function practiceCategory(quiz) {
  const category = typeof quiz?.category === "string" ? quiz.category.trim() : "";
  return category || DEFAULT_PRACTICE_CATEGORY;
}

// Só múltipla escolha e verdadeiro/falso entram no treino.
export function isPracticeQuestion(question) {
  if (!question?.id || !String(question.question_text || "").trim()) return false;
  const { type, data } = parseQuestionOptions(question.options);
  if (type === "true_false") return true;
  if (type !== "multiple_choice") return false;
  return Array.isArray(data) && data.filter((option) => String(option ?? "").trim()).length >= 2;
}

// Limite diário do plano. Se a consulta do plano falhou, não bloqueia quem pode ter pago.
export function practiceDailyLimit(plan) {
  if (plan?.lookupFailed) return Infinity;
  const limit = Number(plan?.practiceDailyLimit);
  return Number.isFinite(limit) && limit >= 0 ? limit : Infinity;
}

export function practiceQuota(plan, usedToday) {
  const daily = practiceDailyLimit(plan);
  const used = Math.max(0, Number(usedToday) || 0);
  if (daily === Infinity) return { daily: null, used, remaining: null };
  return { daily, used, remaining: Math.max(0, daily - used) };
}

// Última resposta de cada questão (a mais recente vale para "acertou" ou "errou").
export function latestAnswers(answers) {
  const latest = new Map();
  for (const answer of answers || []) {
    const time = new Date(answer.answered_at).getTime() || 0;
    const current = latest.get(answer.question_id);
    if (!current || time > current.time) latest.set(answer.question_id, { isCorrect: Boolean(answer.is_correct), time });
  }
  return latest;
}

// questions: questões elegíveis, cada uma com a categoria do quiz em `category`.
export function buildThemes(questions, latest) {
  const themes = new Map();
  for (const question of questions) {
    const theme = themes.get(question.category) || { category: question.category, total: 0, answered: 0, correct: 0, errors: 0 };
    theme.total += 1;
    const last = latest.get(question.id);
    if (last) {
      theme.answered += 1;
      if (last.isCorrect) theme.correct += 1;
      else theme.errors += 1;
    }
    themes.set(question.category, theme);
  }
  return [...themes.values()].sort((a, b) => a.category.localeCompare(b.category, "pt-BR", { sensitivity: "base" }));
}

export function summarizeAnswers(answers, dayStart) {
  const list = answers || [];
  const since = dayStart.getTime();
  return {
    answered: list.length,
    correct: list.filter((answer) => answer.is_correct).length,
    today: list.filter((answer) => new Date(answer.answered_at).getTime() >= since).length,
  };
}

// new: nunca respondidas; errors: a última resposta foi errada; all: qualquer uma.
// `exclude` evita repetir as questões já vistas na sessão.
export function candidateQuestions(questions, latest, mode, exclude = []) {
  const skip = new Set(exclude);
  return questions.filter((question) => {
    if (skip.has(question.id)) return false;
    const last = latest.get(question.id);
    if (mode === "new") return !last;
    if (mode === "errors") return Boolean(last && !last.isCorrect);
    return true;
  });
}

export function pickQuestion(candidates, latest, mode, random = Math.random) {
  if (!candidates.length) return null;
  let pool = candidates;
  // No modo "todas", começa pelas que ainda não foram respondidas.
  if (mode === "all") {
    const unanswered = candidates.filter((question) => !latest.get(question.id));
    if (unanswered.length) pool = unanswered;
  }
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}

export function parseExcludeList(raw) {
  if (typeof raw !== "string" || !raw) return [];
  const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
  return raw.split(",").map((id) => id.trim()).filter((id) => uuid.test(id)).slice(0, 500);
}
