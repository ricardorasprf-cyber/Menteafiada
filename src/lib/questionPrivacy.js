// Perguntas enviadas ao navegador de quem joga: sem gabarito.
// A correção é feita no servidor (src/lib/liveGrading.js e /api/game), que lê o gabarito
// direto do banco; a tela do jogador só recebe a alternativa certa quando o tempo da
// questão acaba (answerRevealed).
import { parseQuestionOptions } from "./liveGrading.js";

export const PUBLIC_QUESTION_FIELDS = "id, quiz_id, question_text, image_url, options, correct_option, time_seconds, question_order";

// Embaralhamento estável: a mesma questão chega sempre na mesma ordem, para a tela não
// reorganizar os itens se as perguntas forem recarregadas no meio da resposta.
function seededShuffle(items, seedText) {
  let seed = 2166136261;
  for (const char of String(seedText)) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  // Nunca entrega a ordem certa quando há como evitar.
  if (copy.length > 1 && copy.every((item, index) => item === items[index])) copy.push(copy.shift());
  return copy;
}

export function publicQuestion(question) {
  const { type, data } = parseQuestionOptions(question?.options);
  let options;
  if (type === "multiple_choice") {
    options = data;
  } else {
    const { correctIndex, correctSequence, correctOrder, ...rest } = data;
    options = { ...rest, type };
    if (Array.isArray(rest.bank)) options.bank = seededShuffle(rest.bank, `${question?.id}:bank`);
    if (type === "sequence_order") options.items = seededShuffle(Array.isArray(correctOrder) ? correctOrder : [], `${question?.id}:items`);
  }
  return {
    id: question?.id,
    quiz_id: question?.quiz_id,
    question_text: question?.question_text,
    image_url: question?.image_url ?? null,
    options,
    time_seconds: question?.time_seconds,
    question_order: question?.question_order,
  };
}

// Alternativa certa de múltipla escolha e verdadeiro/falso (as que a tela pinta de verde).
export function revealedOption(question) {
  const { type, data } = parseQuestionOptions(question?.options);
  if (type === "true_false") return Number(data.correctIndex ?? question?.correct_option ?? 0);
  if (type === "multiple_choice" && question?.correct_option !== null && question?.correct_option !== undefined) {
    return Number(question.correct_option);
  }
  return null;
}
