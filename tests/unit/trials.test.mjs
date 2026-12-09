import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { TRIAL_DAYS, dueTrialMessages, escapeLike, trialAccessUntil, trialMessageText } from "../../src/lib/trials.js";
import { cleanSyncContact } from "../../src/lib/outreach.js";
import { ownerCopy } from "../../src/locales/ownerCopy.js";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const C = createRequire(import.meta.url)("../../extension/lib/core.js");
const DAY = 24 * 60 * 60 * 1000;

const approvedAt = new Date("2026-12-10T15:00:00Z");
const grant = (extra = {}) => ({
  status: "approved",
  decided_at: approvedAt.toISOString(),
  access_until: trialAccessUntil(approvedAt),
  messages_sent: {},
  ...extra,
});
const keysAt = (g, days) => dueTrialMessages(g, new Date(approvedAt.getTime() + days * DAY)).map((m) => m.key);

test("teste dura 15 dias a partir da aprovação", () => {
  assert.equal(TRIAL_DAYS, 15);
  assert.equal(Date.parse(trialAccessUntil(approvedAt)) - approvedAt.getTime(), 15 * DAY);
});

test("mensagens do WhatsApp: na aprovação, 5 dias depois e 3 dias antes do fim", () => {
  assert.deepEqual(keysAt(grant(), 0), ["aprovacao"]);
  assert.deepEqual(keysAt(grant(), 4.9), ["aprovacao"]);
  assert.deepEqual(keysAt(grant(), 5), ["aprovacao", "acompanhamento"]);
  assert.deepEqual(keysAt(grant(), 12), ["aprovacao", "acompanhamento", "fim"]);
  assert.deepEqual(keysAt(grant({ messages_sent: { aprovacao: "x", acompanhamento: "y" } }), 12), ["fim"], "enviada não volta");
  assert.deepEqual(keysAt(grant(), 15), [], "teste vencido não gera mensagem");
  assert.deepEqual(keysAt(grant({ status: "pending" }), 1), [], "pedido pendente não gera mensagem");
});

test("textos das mensagens citam o prazo certo", () => {
  const g = grant();
  assert.match(trialMessageText("aprovacao", g), /25\/12\/2026/);
  assert.match(trialMessageText("fim", g), /25\/12\/2026/);
  assert.match(trialMessageText("acompanhamento", g), /sala ao vivo/);
});

test("e-mail com _ ou % não vira curinga na busca da conta", () => {
  assert.equal(escapeLike("ana_b%c@x.com"), "ana\\_b\\%c@x.com");
});

test("extensão: envio da mensagem do teste chega ao site só com chave válida", () => {
  const contact = cleanSyncContact({
    phone: "5527999990000",
    events: [
      { kind: "trial_message", trial: "aprovacao", at: Date.UTC(2026, 11, 10) },
      { kind: "trial_message", trial: "invalida", at: Date.UTC(2026, 11, 10) },
    ],
  });
  assert.deepEqual(contact.trialSent.map((t) => t.key), ["aprovacao"]);
  assert.equal(contact.events.length, 0, "não vira evento genérico");
});

test("roteiro da IA: teste de 15 dias e cópia antiga sem edição atualizada", () => {
  assert.match(C.DEFAULT_SCRIPT, /teste gratuito de 15 dias do plano Educador Pro/);
  assert.doesNotMatch(C.DEFAULT_SCRIPT, /1 mês/);
  const old045 = C.DEFAULT_SCRIPT.replace("Não ofereça o teste gratuito de 15 dias do plano Educador Pro logo de início.", "Não ofereça o teste de 1 mês logo de início.");
  assert.equal(C.upgradeScript(old045), C.DEFAULT_SCRIPT, "roteiro 0.4.5 sem edição");
  assert.equal(C.upgradeScript(old045 + "\nMinha regra."), old045 + "\nMinha regra.", "roteiro editado é mantido");
});

test("rotas: só o proprietário aprova; aprovação exige conta e grava o prazo", () => {
  const route = read("src/app/api/admin/trials/route.js");
  assert.match(route, /export async function GET\(\) \{\s*if \(!await getOwner\(\)\) return new Response\(null, \{ status: 403 \}\);/);
  assert.match(route, /export async function POST\(request\) \{\s*const owner = await getOwner\(\);\s*if \(!owner\) return new Response\(null, \{ status: 403 \}\);/);
  assert.match(route, /\.eq\("status", "pending"\)\.not\("clerk_id", "is", null\)/, "só pendente com conta");
  assert.match(route, /access_until: trialAccessUntil\(now\)/);
  assert.doesNotMatch(route, /\.delete\(/);
});

test("plano: teste vigente vale como Educador Pro no servidor e na tela", () => {
  assert.match(read("src/lib/serverPlan.js"), /getTrialAccess\(trialDb, user\.id\)\) return resolveUserPlan\(role, "creator_pro"\)/);
  assert.match(read("src/app/api/payments/pix/route.js"), /seatAccessUntil \|\| trialUntil \? "creator_pro"/);
  assert.match(read("src/app/api/courses/studio/route.js"), /getTrialAccess\(db, user\.id\)\) plan = resolveUserPlan\(role, "creator_pro"\)/);
});

test("painel do dono: pop-up, aprovar, recusar e aprovar todos", () => {
  const page = read("src/app/dashboard/owner/page.js");
  assert.match(page, /if \(openPopup && data\.pending\?\.length\) setTrialPopup\(true\);/);
  assert.match(page, /fetchTrials\(\)\.then\(\(data\) => applyTrials\(data, true\)\)/, "pop-up ao entrar no painel");
  assert.match(page, /data-testid="trial-popup"/);
  assert.match(page, /data-testid="trial-actions"/);
  assert.match(page, /trialAction\(\{ action: "approve_all" \}\)/);
  assert.match(page, /t\("owner_trial_until", \{ date: formattedUntil \}\)/);
  for (const key of Object.keys(ownerCopy).filter((k) => k.startsWith("owner_trial_"))) assert.equal(ownerCopy[key].length, 4, key);
});

test("painel do dono não mostra as conversas do WhatsApp dos contatos", () => {
  const route = read("src/app/api/admin/trials/route.js");
  assert.doesNotMatch(route, /outreach_messages|feedback/);
  assert.doesNotMatch(read("src/app/dashboard/owner/page.js"), /trial-feedback|trials.feedback/);
  assert.equal(ownerCopy.owner_trial_feedback, undefined);
});
