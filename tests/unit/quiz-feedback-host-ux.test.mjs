import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { answerRevealed, optionTone } from "../../src/lib/answerReveal.js";
import { quizToolsCopy } from "../../src/locales/quizToolsCopy.js";
import { hostCopy } from "../../src/locales/hostCopy.js";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const play = read("src/app/game/play/page.js");
const host = read("src/app/game/host/page.js");
const chat = read("src/app/components/ArenaChat.js");

test("gabarito só aparece quando o tempo da questão acaba", () => {
  const base = { status: "EM_ANDAMENTO", time_state: "PAUSADO" };
  assert.equal(answerRevealed({ ...base, time_left: 0 }), true, "tempo zerado");
  assert.equal(answerRevealed({ ...base, time_state: "RODANDO", time_left: 0 }), false, "ainda correndo");
  assert.equal(answerRevealed({ ...base, time_left: 7 }), false, "pausado pelo professor no meio do tempo");
  assert.equal(answerRevealed({ ...base, time_left: null }), false, "antes do primeiro Play");
  assert.equal(answerRevealed({ ...base, status: "FINALIZADO", time_left: 0 }), false, "sala finalizada mostra o pódio");
  assert.equal(answerRevealed(null), false);
});

test("cores: certa em verde, escolhida errada em vermelho, demais apagadas", () => {
  const tone = (index, selected) => optionTone({ revealed: true, index, correct: 1, selected });
  assert.deepEqual([0, 1, 2, 3].map((i) => tone(i, 0)), ["wrong", "correct", "muted", "muted"]);
  assert.deepEqual([0, 1, 2, 3].map((i) => tone(i, 1)), ["muted", "correct", "muted", "muted"], "acertou: só verde");
  assert.deepEqual([0, 1, 2, 3].map((i) => tone(i, null)), ["muted", "correct", "muted", "muted"], "não respondeu: mostra a certa");
  assert.equal(optionTone({ revealed: false, index: 1, correct: 1, selected: 0 }), "default", "antes do fim do tempo nada muda");
});

test("tela do aluno usa o gabarito na múltipla escolha e no verdadeiro ou falso", () => {
  assert.match(play, /const revealAnswer = answerRevealed\(session\)/);
  assert.equal((play.match(/data-tone=\{toneOf\(\d, correctTrueFalseIdx\)\}/g) || []).length, 2, "Verdadeiro e Falso");
  assert.match(play, /data-tone=\{tone\}/, "alternativas da múltipla escolha");
  for (const key of ["play_correct_answer", "play_your_answer", "play_your_answer_correct"]) assert.equal(quizToolsCopy[key]?.length, 4, key);
});

test("finalizar a sala pede confirmação em todos os caminhos", () => {
  assert.doesNotMatch(host, /onClick=\{handleEndGame\}/, "nenhum botão finaliza direto");
  assert.match(host, /if \(nextIdx >= questions\.length\) \{\s*requestEndGame\(\);/, "Próxima na última questão (e atalho de teclado)");
  assert.match(host, /setShowEndConfirm\(false\);\s*await handleEndGame\(\);/, "só o botão Finalizar da confirmação encerra");
  for (const key of ["host_end_confirm_title", "host_end_confirm_text", "host_end_confirm_cancel", "host_end_confirm_ok"]) assert.equal(hostCopy[key]?.length, 4, key);
});

test("sorteio abre por inteiro: fecha o painel lateral e fica acima de tudo", () => {
  assert.match(host, /setIsDrawerOpen\(false\);\s*setShowRoulette\(true\);/);
  assert.match(host, /\{showRoulette && createPortal\(/);
});

test("chat da sala: fora da impressão/PDF e encerrado com a sala", () => {
  assert.match(chat, /className="fixed bottom-6 right-6 z-50 font-sans print:hidden"/);
  assert.match(host, /session\.status !== "FINALIZADO" && \(\s*<ArenaChat/);
  assert.match(play, /session\.status !== "FINALIZADO" && \(\s*<ArenaChat/);
});
