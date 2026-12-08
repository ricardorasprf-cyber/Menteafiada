import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const vercel = JSON.parse(fs.readFileSync(new URL("../../vercel.json", import.meta.url), "utf8"));
const csp = vercel.headers.flatMap((h) => h.headers).find((h) => h.key === "Content-Security-Policy").value;
const directive = (name) => (csp.split(";").map((d) => d.trim()).find((d) => d.startsWith(`${name} `)) || "").split(/\s+/).slice(1);

test("imagens das questões: a política de segurança aceita imagens HTTPS de qualquer site", () => {
  const img = directive("img-src");
  assert.ok(img.includes("https:"), "img-src precisa aceitar https: (as questões usam links de Unsplash, Wikimedia e outros sites)");
  assert.ok(img.includes("'self'") && img.includes("data:") && img.includes("blob:"));
});

test("a liberação vale só para imagens: scripts, conexões e frames continuam restritos", () => {
  for (const name of ["default-src", "script-src", "connect-src", "frame-src"]) {
    const list = directive(name);
    assert.ok(list.length, `${name} presente`);
    assert.ok(!list.includes("https:") && !list.includes("*"), `${name} não pode liberar qualquer site`);
  }
});
