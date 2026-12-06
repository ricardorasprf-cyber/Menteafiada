// Correção das respostas das partidas ao vivo, feita no servidor com o mesmo critério da tela do jogador.

export const LIVE_BASE_POINTS = 500;
export const LIVE_SPEED_POINTS = 25;

// Pergunta usada quando a sala é criada sem quiz (quiz de demonstração).
export const LIVE_DEMO_QUESTION = {
  question_text: "Qual é a capital do Brasil?",
  image_url: null,
  options: ["São Paulo", "Rio de Janeiro", "Brasília", "Salvador"],
  correct_option: 2,
  time_seconds: 15,
};

export function parseQuestionOptions(rawOptions) {
  let parsed = rawOptions;
  if (typeof rawOptions === "string") {
    try {
      parsed = JSON.parse(rawOptions);
    } catch {
      parsed = [];
    }
  }
  if (parsed && !Array.isArray(parsed) && typeof parsed === "object") {
    return { type: parsed.type || "multiple_choice", data: parsed };
  }
  return { type: "multiple_choice", data: Array.isArray(parsed) ? parsed : [] };
}

const sameWords = (expected, given) =>
  Array.isArray(expected) &&
  Array.isArray(given) &&
  expected.length === given.length &&
  expected.every((word, idx) => String(word).trim().toLowerCase() === String(given[idx] ?? "").trim().toLowerCase());

// answer: { option } para múltipla escolha e verdadeiro/falso; { sequence } para lacunas e ordenação.
// Devolve { isCorrect, selectedOption } ou null se a resposta não combina com o tipo da pergunta.
export function gradeAnswer(question, answer) {
  const { type, data } = parseQuestionOptions(question?.options);
  if (type === "fill_blanks" || type === "sequence_order") {
    if (!Array.isArray(answer?.sequence) || answer.sequence.length > 100) return null;
    const expected = type === "fill_blanks" ? data.correctSequence || [] : data.correctOrder || [];
    const isCorrect = sameWords(expected, answer.sequence);
    return { isCorrect, selectedOption: isCorrect ? 0 : -1 };
  }
  const option = Number(answer?.option);
  if (!Number.isInteger(option) || option < 0 || option > 1000) return null;
  const expected =
    type === "true_false"
      ? Number(data.correctIndex ?? question?.correct_option ?? 0)
      : question?.correct_option !== undefined && question?.correct_option !== null
        ? Number(question.correct_option)
        : -1;
  return { isCorrect: expected === option, selectedOption: option };
}

export function livePoints(isCorrect, timeLeft, timeSeconds) {
  if (!isCorrect) return 0;
  const limit = Math.max(0, Number(timeSeconds) || 0);
  const left = Math.min(limit, Math.max(0, Math.floor(Number(timeLeft) || 0)));
  return LIVE_BASE_POINTS + left * LIVE_SPEED_POINTS;
}
