import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import {
  cleanProspectRow, cleanSyncContact, outreachCounts, outreachQueue, syncTokenMatches,
} from "../../src/lib/outreach.js";
import { parseCsv, toCsv } from "../../src/lib/outreachCsv.js";

const require = createRequire(import.meta.url);
const core = require("../../extension/lib/core.js");

test("linha do catálogo: exige WhatsApp e instituição, limpa estrelas, UF e listas", () => {
  const p = cleanProspectRow({ phone: "(21) 97777-6666", org: "Colégio Beta Online", uf: "rj", stars: "7", tools: "Kahoot | Mentimeter", rating_reasons: "Usa Kahoot, EAD", has_portal: "sim" });
  assert.equal(p.phone, "5521977776666");
  assert.equal(p.uf, "RJ");
  assert.equal(p.stars, 3, "fora de 1..5 volta para 3");
  assert.deepEqual(p.tools, ["kahoot", "mentimeter"]);
  assert.deepEqual(p.rating_reasons, ["Usa Kahoot", "EAD"]);
  assert.equal(p.has_portal, true);
  assert.equal(cleanProspectRow({ phone: "123", org: "X" }), null);
  assert.equal(cleanProspectRow({ phone: "21977776666" }), null);
  assert.equal(cleanProspectRow({ whatsapp: "21977776666", escola: "Escola Y", estrelas: "5" }).stars, 5);
});

test("contato da extensão: só campos de acompanhamento, mensagens e eventos válidos", () => {
  const c = cleanSyncContact({
    phone: "5521977776666", status: "interessado", email: "Ana@X.com", optOut: false, firstContactAt: 1796600000000,
    stars: 5, org: "não deve passar",
    messages: [{ id: "M1", dir: "out", text: "Oi" }, { id: "M2", dir: "in", text: "" }, { dir: "in", text: "sem id" }],
    events: [{ kind: "auto_send", text: "ok", at: 1 }, { kind: "hack", text: "x" }],
  });
  assert.equal(c.fields.status, "interessado");
  assert.equal(c.fields.email, "ana@x.com");
  assert.equal(c.fields.stars, undefined);
  assert.equal(c.fields.org, undefined);
  assert.equal(c.fields.opt_out, undefined, "false não sobrescreve recusa registrada");
  assert.match(c.fields.first_contact_at, /^2026-/);
  assert.equal(c.messages.length, 1);
  assert.deepEqual(c.events.map((e) => e.kind), ["auto_send"]);
  assert.equal(cleanSyncContact({ phone: "lid:999" }), null);
  assert.equal(cleanSyncContact({ phone: "5521977776666", status: "inventado" }).fields.status, undefined);
});

test("fila: decisão sua, quem respondeu, retorno vencido e novos por estrelas", () => {
  const now = Date.parse("2026-12-10T12:00:00Z");
  const q = outreachQueue([
    { id: "a", org: "A", stars: 3, status: "prospect" },
    { id: "b", org: "B", stars: 5, status: "prospect" },
    { id: "c", org: "C", stars: 1, status: "conversando", last_incoming_at: "2026-12-10T10:00:00Z", last_outgoing_at: "2026-12-10T09:00:00Z" },
    { id: "d", org: "D", stars: 2, status: "contatado", next_follow_up_at: "2026-12-09T00:00:00Z" },
    { id: "e", org: "E", stars: 4, status: "humano" },
    { id: "f", org: "F", stars: 5, status: "nao_quer", opt_out: true },
    { id: "g", org: "G", stars: 5, status: "contatado", next_follow_up_at: "2026-12-20T00:00:00Z" },
  ], now);
  assert.deepEqual(q.map((p) => p.id), ["e", "c", "d", "b", "a"]);
  assert.equal(q[3].reason, "Novo");
  const counts = outreachCounts([{ status: "prospect" }, { status: "contatado", first_contact_at: "x" }, { status: "conversando", first_contact_at: "x", last_incoming_at: "y" }]);
  assert.deepEqual([counts.total, counts.contacted, counts.replied, counts.byStatus.contatado], [3, 2, 1, 1]);
});

test("token da extensão", () => {
  const secret = "x".repeat(40);
  assert.equal(syncTokenMatches(`Bearer ${secret}`, secret), true);
  assert.equal(syncTokenMatches("Bearer errado", secret), false);
  assert.equal(syncTokenMatches("", secret), false);
  assert.equal(syncTokenMatches(`Bearer ${secret}`, "curto"), false, "segredo fraco recusa tudo");
  assert.equal(syncTokenMatches("Bearer qualquer", undefined), false);
});

test("CSV do painel: ida e volta, proteção contra fórmula", () => {
  const rows = parseCsv('phone;org;stars;tools\n21977776666;"Escola ""Beta""";5;kahoot\n');
  assert.equal(rows[0].org, 'Escola "Beta"');
  const csv = toCsv([{ phone: "5521977776666", org: "=HYPERLINK()", tools: ["kahoot", "mentimeter"] }]);
  assert.match(csv, /'=HYPERLINK/);
  assert.match(csv, /kahoot \| mentimeter/);
});

test("extensão: catálogo do site entra sem apagar conversas", () => {
  const local = { "5521977776666": { phone: "5521977776666", status: "conversando", messages: [{ id: "1", dir: "in", text: "oi" }], name: "Carlos" } };
  const { contacts, added } = core.mergeCatalog(local, [
    { phone: "5521977776666", org: "Colégio Beta", stars: 5, status: "prospect" },
    { phone: "5531966665555", org: "Instituto Gama", stars: 4, status: "prospect", tools: ["kahoot"] },
    { phone: "x", org: "inválido" },
  ]);
  assert.equal(added, 1);
  assert.equal(contacts["5521977776666"].messages.length, 1);
  assert.equal(contacts["5521977776666"].status, "conversando");
  assert.equal(contacts["5521977776666"].score, 5);
  assert.equal(contacts["5531966665555"].status, "prospect");
  const optOut = core.mergeCatalog(contacts, [{ phone: "5521977776666", org: "Colégio Beta", stars: 5, status: "nao_quer" }]).contacts;
  assert.equal(optOut["5521977776666"].optOut, true);
  assert.equal(optOut["5521977776666"].auto, false);
});
