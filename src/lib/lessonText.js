// Texto das aulas em marcação simples, sem HTML (o React escapa tudo):
//   "## Título" e "### Subtítulo"  -> cabeçalhos
//   "- item"                        -> lista
//   "1. item"                       -> lista numerada
//   "> texto"                       -> caixa de dica
//   "Resposta: texto"               -> resposta escondida atrás de "Ver resposta"
//   linha em branco                 -> separa parágrafos; "**texto**" -> negrito
// Textos antigos, sem marcação, viram um ou mais parágrafos, como antes.

const RULES = [
  [/^###\s+(.*)$/, "h3"],
  [/^##\s+(.*)$/, "h2"],
  [/^[-•]\s+(.*)$/, "ul"],
  [/^\d+[.)]\s+(.*)$/, "ol"],
  [/^>\s?(.*)$/, "tip"],
  [/^Resposta:\s*(.*)$/i, "answer"],
];

function classify(line) {
  for (const [pattern, type] of RULES) {
    const match = line.match(pattern);
    if (match) return { type, text: match[1].trim() };
  }
  return { type: "p", text: line.trim() };
}

export function parseLessonText(source) {
  const text = typeof source === "string" ? source.replace(/\r\n?/g, "\n") : "";
  const blocks = [];
  let previousBlank = true;
  for (const raw of text.split("\n")) {
    if (!raw.trim()) {
      previousBlank = true;
      continue;
    }
    const { type, text: content } = classify(raw);
    const last = blocks[blocks.length - 1];
    const listType = type === "ul" || type === "ol";
    if (listType && last?.type === type) {
      last.items.push(content);
    } else if ((type === "p" || type === "tip") && last?.type === type && !previousBlank) {
      last.text += ` ${content}`;
    } else if (listType) {
      blocks.push({ type, items: [content] });
    } else {
      blocks.push({ type, text: content });
    }
    previousBlank = false;
  }
  return blocks;
}

// Divide o texto em trechos normais e em negrito ("**...**").
export function inlineSegments(text) {
  const segments = [];
  const pattern = /\*\*(.+?)\*\*/g;
  let index = 0;
  for (const match of String(text ?? "").matchAll(pattern)) {
    if (match.index > index) segments.push({ bold: false, text: text.slice(index, match.index) });
    segments.push({ bold: true, text: match[1] });
    index = match.index + match[0].length;
  }
  if (index < String(text ?? "").length) segments.push({ bold: false, text: String(text).slice(index) });
  return segments;
}
