// Gera o SQL que insere os quizzes oficiais do fundador (supabase/seeds/quizzes-fundador.json).
// Uso: node scripts/seed-quizzes-fundador.mjs <url-base> [arquivo-saida.sql]
//   ex.: node scripts/seed-quizzes-fundador.mjs https://menteafiada.net seed.sql
// Os ids são fixos (derivados do slug), e o SQL usa "on conflict do nothing":
// rodar de novo não duplica nem altera o que já existe.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SEED = path.join(root, "supabase", "seeds", "quizzes-fundador.json");

// UUID estável (formato v5) a partir de um nome.
export function stableUuid(name) {
  const h = createHash("sha1").update(`menteafiada:quizzes-fundador:${name}`).digest();
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

const sql = (v) => (v === null ? "null" : `'${String(v).replace(/'/g, "''")}'`);

export function buildSeedSql(seed, baseUrl) {
  const base = String(baseUrl || "").replace(/\/+$/, "");
  if (!/^https?:\/\/[^/]+/i.test(base)) throw new Error("Informe a URL base (http:// ou https://).");
  const { clerk_id: author, name: authorName } = seed.author;
  const lines = ["begin;"];
  for (const quiz of seed.quizzes) {
    if (quiz.questions.length !== 10) throw new Error(`${quiz.slug}: esperava 10 questões`);
    const quizId = stableUuid(quiz.slug);
    lines.push(
      `insert into quizzes (id, title, created_by, is_public, is_official, subject, category, is_arena_eligible, author_name, difficulty) values (` +
        [quizId, quiz.title, author].map(sql).join(", ") +
        `, true, true, ${sql(quiz.category)}, ${sql(quiz.category)}, true, ${sql(authorName)}, 'fácil') on conflict (id) do nothing;`
    );
    quiz.questions.forEach((q, i) => {
      const nn = String(i + 1).padStart(2, "0");
      if (q.options.length !== 4 || q.correct < 0 || q.correct > 3) throw new Error(`${quiz.slug}/${nn}: alternativas inválidas`);
      const seconds = q.level === "difícil" ? 30 : 20;
      lines.push(
        `insert into questions (id, quiz_id, question_text, image_url, options, correct_option, time_seconds, question_order) values (` +
          [stableUuid(`${quiz.slug}/${nn}`), quizId, q.text, `${base}/quiz/${quiz.slug}/${nn}.webp`].map(sql).join(", ") +
          `, ${sql(JSON.stringify(q.options))}::jsonb, ${q.correct}, ${seconds}, ${i + 1}) on conflict (id) do nothing;`
      );
    });
  }
  lines.push("commit;");
  return lines.join("\n") + "\n";
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [baseUrl, out] = process.argv.slice(2);
  const text = buildSeedSql(JSON.parse(readFileSync(SEED, "utf8")), baseUrl);
  if (out) writeFileSync(out, text);
  else process.stdout.write(text);
}
