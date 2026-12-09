import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { coursesCopy } from "../../src/locales/coursesCopy.js";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("Arena mostra a imagem cadastrada na questão", () => {
  const arena = read("src/app/arena/[pin]/page.js");
  assert.match(arena, /import QuestionImage from "@\/app\/components\/QuestionImage";/);
  assert.match(arena, /currentQuestion\.image_url && \(\s*<QuestionImage[\s\S]*?url=\{currentQuestion\.image_url\}/);
  const image = read("src/app/components/QuestionImage.js");
  assert.match(image, /wsrv\.nl/, "segunda tentativa quando o endereço original falha");
  assert.match(image, /if \(!url \|\| failed\) return null;/, "sem quadro vazio quando a imagem não carrega");
});

test("certificado imprime só a folha, em A4 paisagem", () => {
  const cert = read("src/app/components/CourseCertificate.js");
  assert.match(cert, /@page \{ size: A4 landscape; margin: 0; \}/);
  assert.match(cert, /body > \*:not\(\[data-certificate-print\]\) \{ display: none !important; \}/);
  assert.match(cert, /createPortal\(/);
  assert.doesNotMatch(read("src/app/dashboard/courses/page.js"), /window\.print\(\)/, "a página não imprime mais tudo");
});

test("certificado pede a confirmação do nome antes de gerar", () => {
  const cert = read("src/app/components/CourseCertificate.js");
  assert.match(cert, /if \(!confirmedName\) \{/);
  assert.match(cert, /if \(validName\) setConfirmedName\(cleanName\);/);
  assert.ok(cert.includes('draftName.replace(/\\s+/g, " ").trim()'), "só junta espaços repetidos; não remove letras");
  assert.match(cert, /\{confirmedName\}/);
  assert.doesNotMatch(cert, /\{studentName\}/, "o nome impresso é o confirmado");
});

test("data de conclusão e código de autenticidade únicos", () => {
  const page = read("src/app/dashboard/courses/page.js");
  assert.match(page, /const completionDate = \(course\) =>/);
  assert.match(page, /dateText=\{formatCertificateDate\(selectedCertificate\)\}/);
  assert.match(page, /const verificationCode = certificateCode\(course\);/);
  assert.match(page, /code=\{certificateCode\(selectedCertificate\)\}/);
  for (const key of ["courses_cert_intro", "courses_cert_completed", "courses_cert_workload", "courses_cert_date_label", "courses_cert_seal",
    "courses_cert_confirm_title", "courses_cert_confirm_text", "courses_cert_confirm_label", "courses_cert_confirm_button", "courses_cert_confirm_invalid"]) {
    assert.equal(coursesCopy[key]?.length, 4, key);
  }
});
