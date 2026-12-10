// Valida uma questão vinda do navegador; devolve só as colunas permitidas.
export function cleanQuestion(raw) {
  if (!raw || typeof raw !== "object") return null;
  const text = typeof raw.question_text === "string" ? raw.question_text.trim() : "";
  if (!text || text.length > 2000) return null;
  const options = raw.options;
  const optionsSize = JSON.stringify(options ?? null).length;
  if (options === null || options === undefined || typeof options !== "object" || optionsSize > 20000) return null;
  const correct = Number(raw.correct_option ?? 0);
  if (!Number.isSafeInteger(correct) || correct < 0 || correct > 1000) return null;
  const seconds = Number(raw.time_seconds ?? 20);
  if (!Number.isSafeInteger(seconds) || seconds < 1 || seconds > 3600) return null;
  const image = typeof raw.image_url === "string" && raw.image_url.trim() ? raw.image_url.trim() : null;
  if (image && (image.length > 2000 || !/^https?:\/\//i.test(image))) return null;
  const explanation = typeof raw.explanation === "string" && raw.explanation.trim() ? raw.explanation.trim() : null;
  if (explanation && explanation.length > 2000) return null;
  return { question_text: text, options, correct_option: correct, time_seconds: seconds, image_url: image, explanation };
}
