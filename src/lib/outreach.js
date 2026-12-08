// Divulgação: regras do catálogo de prospects e da sincronização com a extensão Copiloto de Conversa.
import { createHash, timingSafeEqual } from "node:crypto";
import { TRIAL_MESSAGES } from "./trials.js";

const TRIAL_MESSAGE_KEYS = TRIAL_MESSAGES.map((m) => m.key);

export const OUTREACH_STATUSES = [
  "prospect", "contatado", "conversando", "interessado", "teste", "assinou", "sem_resposta", "humano", "nao_quer",
];
const CLOSED = new Set(["assinou", "nao_quer", "sem_resposta"]);

export const PROSPECT_FIELDS =
  "id, phone, org, name, segment, city, uf, site, source_url, stars, rating_reasons, tools, has_portal, status, email, notes, next_step, opt_out, follow_ups, first_contact_at, last_outgoing_at, last_incoming_at, next_follow_up_at, created_at, updated_at";

const text = (value, max) => {
  const s = String(value ?? "").replace(/[\u0000-\u001f]/g, " ").trim();
  return s ? s.slice(0, max) : null;
};
const iso = (value) => {
  if (value == null || value === "") return null;
  const date = new Date(typeof value === "number" ? value : String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};
const list = (value, max = 12) =>
  (Array.isArray(value) ? value : String(value ?? "").split(/[|,]/))
    .map((v) => text(v, 80)).filter(Boolean).slice(0, max);

export function normalizePhone(value) {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 10 || digits.length === 11) digits = "55" + digits;
  return digits.length >= 12 && digits.length <= 15 ? digits : "";
}

function bool(value) {
  if (typeof value === "boolean") return value;
  const s = String(value ?? "").trim().toLowerCase();
  if (["sim", "s", "true", "1", "yes"].includes(s)) return true;
  if (["não", "nao", "n", "false", "0", "no"].includes(s)) return false;
  return null;
}

// Linha de catálogo (CSV do painel ou da pesquisa). Retorna null quando falta WhatsApp ou instituição.
export function cleanProspectRow(row) {
  const phone = normalizePhone(row?.phone ?? row?.whatsapp ?? row?.telefone);
  const org = text(row?.org ?? row?.instituicao ?? row?.escola, 200);
  if (!phone || !org || org.length < 2) return null;
  const stars = Math.round(Number(row?.stars ?? row?.estrelas));
  const uf = text(row?.uf, 2)?.toUpperCase();
  return {
    phone,
    org,
    name: text(row?.name ?? row?.contato, 120),
    segment: text(row?.segment ?? row?.segmento, 120),
    city: text(row?.city ?? row?.cidade, 120),
    uf: uf && /^[A-Z]{2}$/.test(uf) ? uf : null,
    site: text(row?.site, 300),
    source_url: text(row?.source_url ?? row?.fonte, 500),
    stars: stars >= 1 && stars <= 5 ? stars : 3,
    rating_reasons: list(row?.rating_reasons ?? row?.motivos),
    tools: list(row?.tools ?? row?.ferramentas).map((t) => t.toLowerCase()),
    has_portal: bool(row?.has_portal ?? row?.portal),
    notes: text(row?.notes ?? row?.observacoes, 2000),
  };
}

// Contato enviado pela extensão. Só campos de acompanhamento; catálogo continua sendo do painel.
export function cleanSyncContact(contact) {
  const phone = normalizePhone(contact?.phone);
  if (!phone) return null;
  const status = OUTREACH_STATUSES.includes(contact?.status) ? contact.status : null;
  const messages = (Array.isArray(contact?.messages) ? contact.messages : [])
    .slice(-200)
    .map((m) => ({
      wa_message_id: text(m?.id, 200),
      direction: m?.dir === "out" ? "out" : "in",
      body: text(m?.text, 8000),
      auto: Boolean(m?.auto),
      wa_time: text(m?.at, 40),
    }))
    .filter((m) => m.wa_message_id && m.body);
  const events = (Array.isArray(contact?.events) ? contact.events : [])
    .slice(-50)
    .filter((e) => ["status", "ai_suggestion", "auto_send", "manual_send", "opt_out", "handoff", "note"].includes(e?.kind))
    .map((e) => ({ kind: e.kind, detail: { text: text(e.text, 500), at: iso(e.at) } }));
  // Mensagem de acompanhamento do teste de 15 dias enviada pela extensão.
  const trialSent = (Array.isArray(contact?.events) ? contact.events : [])
    .filter((e) => e?.kind === "trial_message" && TRIAL_MESSAGE_KEYS.includes(e?.trial))
    .map((e) => ({ key: e.trial, at: iso(e.at) || new Date().toISOString() }));
  return {
    phone,
    fields: Object.fromEntries(Object.entries({
      status,
      name: text(contact?.name, 120),
      email: text(contact?.email, 200)?.toLowerCase() ?? null,
      notes: text(contact?.notes, 2000),
      next_step: text(contact?.nextStep, 300),
      opt_out: contact?.optOut === true ? true : null,
      follow_ups: Number.isInteger(contact?.followUps) ? Math.min(contact.followUps, 20) : null,
      first_contact_at: iso(contact?.firstContactAt),
      last_incoming_at: iso(contact?.lastIncomingAt),
      last_outgoing_at: iso(contact?.lastOutgoingAt),
      next_follow_up_at: iso(contact?.nextFollowUpAt),
    }).filter(([, v]) => v != null)),
    messages,
    events,
    trialSent,
  };
}

// Fila de "Próximos contatos": decisão sua, quem respondeu, retornos vencidos e prospects novos por estrelas.
export function outreachQueue(prospects, now = Date.now()) {
  const items = [];
  for (const p of prospects || []) {
    if (p.opt_out || p.status === "nao_quer" || p.status === "assinou") continue;
    const incoming = p.last_incoming_at ? Date.parse(p.last_incoming_at) : 0;
    const outgoing = p.last_outgoing_at ? Date.parse(p.last_outgoing_at) : 0;
    let priority = null, reason = "";
    if (p.status === "humano") [priority, reason] = [0, "Precisa de você"];
    else if (incoming && incoming > outgoing) [priority, reason] = [1, "Respondeu"];
    else if (p.next_follow_up_at && Date.parse(p.next_follow_up_at) <= now && !CLOSED.has(p.status)) [priority, reason] = [2, "Retorno vencido"];
    else if (p.status === "prospect") [priority, reason] = [3, "Novo"];
    if (priority != null) items.push({ ...p, priority, reason });
  }
  return items.sort((a, b) =>
    a.priority - b.priority || (b.stars || 0) - (a.stars || 0) || String(a.org).localeCompare(String(b.org), "pt-BR"));
}

export function outreachCounts(prospects) {
  const counts = Object.fromEntries(OUTREACH_STATUSES.map((s) => [s, 0]));
  for (const p of prospects || []) counts[p.status] = (counts[p.status] || 0) + 1;
  const contacted = (prospects || []).filter((p) => p.first_contact_at).length;
  const replied = (prospects || []).filter((p) => p.last_incoming_at).length;
  return { total: (prospects || []).length, contacted, replied, byStatus: counts };
}

// Token da extensão (Authorization: Bearer ...), comparado sem vazar tempo.
export function syncTokenMatches(header, secret = process.env.OUTREACH_SYNC_TOKEN) {
  if (!secret || secret.length < 24) return false;
  const given = String(header ?? "").replace(/^Bearer\s+/i, "");
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(secret).digest();
  return given.length > 0 && timingSafeEqual(a, b);
}
