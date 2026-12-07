"use client";

// Mostra o texto de uma aula com cabeçalhos, listas, dicas e respostas escondidas.
// Ver a marcação aceita em src/lib/lessonText.js.

import { inlineSegments, parseLessonText } from "@/lib/lessonText";
import { useLanguage } from "@/contexts/LanguageContext";

function Inline({ text }) {
  return inlineSegments(text).map((segment, index) =>
    segment.bold ? <strong key={index} className="font-extrabold">{segment.text}</strong> : <span key={index}>{segment.text}</span>,
  );
}

export default function LessonText({ text, tipClassName = "" }) {
  const { t } = useLanguage();
  const blocks = parseLessonText(text);
  if (!blocks.length) return null;
  return (
    <div className="space-y-3 text-sm md:text-base leading-relaxed" data-testid="lesson-text">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "h2":
            return <h3 key={index} className="text-lg md:text-xl font-black pt-3"><Inline text={block.text} /></h3>;
          case "h3":
            return <h4 key={index} className="text-base md:text-lg font-extrabold pt-2"><Inline text={block.text} /></h4>;
          case "ul":
            return (
              <ul key={index} className="list-disc pl-6 space-y-1">
                {block.items.map((item, i) => <li key={i}><Inline text={item} /></li>)}
              </ul>
            );
          case "ol":
            return (
              <ol key={index} className="list-decimal pl-6 space-y-1">
                {block.items.map((item, i) => <li key={i}><Inline text={item} /></li>)}
              </ol>
            );
          case "tip":
            return (
              <p key={index} className={`rounded-2xl border-l-4 border-amber-500 bg-amber-500/10 px-4 py-3 ${tipClassName}`}>
                <span aria-hidden="true">💡 </span><Inline text={block.text} />
              </p>
            );
          case "answer":
            return (
              <details key={index} className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2">
                <summary className="cursor-pointer font-extrabold select-none">
                  <span aria-hidden="true">✅ </span>{t("lesson_show_answer")}
                </summary>
                <p className="pt-2"><Inline text={block.text} /></p>
              </details>
            );
          default:
            return <p key={index} className="opacity-90"><Inline text={block.text} /></p>;
        }
      })}
    </div>
  );
}
