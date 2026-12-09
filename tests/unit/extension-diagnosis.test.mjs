import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const C = require("../../extension/lib/core.js");
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const group = (count, sample = { disabled: false }) => [{ selector: "x", count, visible: count, sample }];

test("resumo do diagnóstico: tudo encontrado e resposta lida", () => {
  const lines = C.diagnosisSummary({
    provider: "ChatGPT", ok: true,
    page: { groups: { input: group(1), send: group(1), reply: group(0), stop: group(0) }, paste: { ok: true, duplicated: false, ms: 600, sendButton: { disabled: false } } },
    reply: { started: true, stable: 2, firstMs: 2100, totalMs: 6400, hasMeta: true, parsed: ["OK"], threadSaved: true, missedPolls: 0 },
  });
  assert.deepEqual(lines, [
    "✅ campo de texto encontrado", "✅ botão de enviar encontrado", "✅ colar funcionou (0.6 s)",
    "✅ resposta lida: início em 2.1 s, completa em 6.4 s",
  ]);
});

test("resumo do diagnóstico aponta o que falhou", () => {
  const lines = C.diagnosisSummary({
    provider: "Gemini", ok: true,
    page: { groups: { input: group(0), send: group(0), reply: group(0) }, paste: { ok: false } },
    reply: { started: false, stable: 0, missedPolls: 5 },
  });
  assert.ok(lines.includes("❌ campo de texto não encontrado (você está logado?)"));
  assert.ok(lines.includes("❌ botão de enviar não encontrado"));
  assert.ok(lines.includes("❌ não consegui colar o texto"));
  assert.ok(lines.includes("❌ a resposta da IA não foi detectada na página (seletor de resposta)"));
  assert.ok(lines.some((l) => l.includes("5 vezes")));
  assert.deepEqual(C.diagnosisSummary({ provider: "Claude", error: "A aba da IA foi fechada." }), ["❌ Claude: A aba da IA foi fechada."]);
  const noMeta = C.diagnosisSummary({ ok: true, page: { groups: { input: group(1), send: group(1) } }, reply: { started: true, stable: 10, firstMs: 1000, totalMs: 15000, hasMeta: false, parsed: ["OK"], threadSaved: false } });
  assert.ok(noMeta.some((l) => l.includes("##meta")));
  assert.ok(noMeta.some((l) => l.includes("conversa nova")));
});

test("extensão: botões do diagnóstico, mensagem diagnose-ai e versão 0.4.11", () => {
  assert.match(read("extension/panel/panel.html"), /id="diagAi"[\s\S]*id="diagAiFull"/);
  assert.match(read("extension/background.js"), /case "diagnose-ai":/);
  assert.match(read("extension/content/ai.js"), /message\.type === "ai-diagnose"/);
  assert.equal(JSON.parse(read("extension/manifest.json")).version, "0.4.11");
});
