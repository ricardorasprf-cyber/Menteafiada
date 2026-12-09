// Teste de 15 dias do Educador Pro, aprovado pelo proprietário a partir da Divulgação.
// Tabela trial_grants (migração 20261214120000): pedido pendente -> aprovado (com prazo) ou recusado.
import { getCouponAccess } from "./partnerCoupons.js";

export const TRIAL_DAYS = 15;
const DAY_MS = 24 * 60 * 60 * 1000;

// Mensagens de acompanhamento pelo WhatsApp, enviadas com o clique do proprietário na extensão.
// "after" conta da aprovação; "before" conta do fim do teste.
export const TRIAL_MESSAGES = [
  { key: "aprovacao", label: "Aviso de liberação", after: 0 },
  { key: "acompanhamento", label: "Como está sendo (5 dias)", after: 5 },
  { key: "fim", label: "Fim do teste (3 dias antes)", before: 3 },
];

const formatDate = (iso) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(iso));

export function trialMessageText(key, grant) {
  const until = formatDate(grant.access_until);
  if (key === "aprovacao") {
    return `Olá! Seu acesso de teste ao Mente Afiada (plano Educador Pro) foi liberado até ${until}. É só entrar em https://menteafiada.net com o seu e-mail. Qualquer dúvida, é só me chamar por aqui!`;
  }
  if (key === "acompanhamento") {
    return "Olá! Como está sendo usar o Mente Afiada? Já conseguiu fazer a primeira sala ao vivo com a turma? Se quiser, te ajudo com alguma dúvida.";
  }
  return `Olá! Seu teste do Mente Afiada termina em ${until}. O que achou da experiência? Sua opinião ajuda muito. Se quiser continuar com o plano, te explico como fica.`;
}

// Mensagens já devidas e ainda não enviadas de um teste aprovado e vigente.
export function dueTrialMessages(grant, now = new Date()) {
  if (grant?.status !== "approved" || !grant.decided_at || !grant.access_until) return [];
  const t = now.getTime();
  const end = Date.parse(grant.access_until);
  if (t >= end) return [];
  const start = Date.parse(grant.decided_at);
  const sent = grant.messages_sent || {};
  return TRIAL_MESSAGES
    .filter((m) => !sent[m.key])
    .filter((m) => t >= (m.before !== undefined ? end - m.before * DAY_MS : start + m.after * DAY_MS))
    .map((m) => ({ key: m.key, label: m.label, text: trialMessageText(m.key, grant) }));
}

export function trialAccessUntil(now = new Date(), days = TRIAL_DAYS) {
  return new Date(now.getTime() + days * DAY_MS).toISOString();
}

const normalizeEmail = (value) => String(value ?? "").trim().toLowerCase() || null;
// E-mail comparado sem diferenciar maiúsculas; "_" e "%" não podem virar curinga.
export const escapeLike = (value) => String(value).replace(/[\\%_]/g, (char) => "\\" + char);

// Cria os pedidos que faltam (contatos em "Teste liberado" sem pedido) e liga pedidos sem conta
// à conta de mesmo e-mail. Pedidos existentes nunca mudam de situação aqui.
export async function syncTrialRequests(db) {
  const { data: prospects, error } = await db.from("outreach_prospects").select("id, email").eq("status", "teste");
  if (error) throw error;
  if (prospects.length) {
    const rows = prospects.map((p) => ({ prospect_id: p.id, email: normalizeEmail(p.email) }));
    const { error: insertError } = await db.from("trial_grants")
      .upsert(rows, { onConflict: "prospect_id", ignoreDuplicates: true });
    if (insertError) throw insertError;
  }
  const { data: unlinked, error: unlinkedError } = await db.from("trial_grants")
    .select("id, prospect_id, email").eq("status", "pending").is("clerk_id", null);
  if (unlinkedError) throw unlinkedError;
  const emailOf = new Map(prospects.map((p) => [p.id, normalizeEmail(p.email)]));
  for (const grant of unlinked) {
    const email = emailOf.get(grant.prospect_id) || grant.email;
    if (!email) continue;
    const { data: profile } = await db.from("profiles").select("clerk_id").ilike("email", escapeLike(email)).limit(1).maybeSingle();
    if (profile?.clerk_id) {
      await db.from("trial_grants").update({ clerk_id: profile.clerk_id, email }).eq("id", grant.id).is("clerk_id", null);
    }
  }
}

// Fim do teste vigente de uma conta, ou null: teste aprovado pelo proprietário ou cupom de parceiro.
export async function getTrialAccess(db, clerkId, now = new Date()) {
  const { data, error } = await db.from("trial_grants").select("access_until")
    .eq("clerk_id", clerkId).eq("status", "approved").gt("access_until", now.toISOString())
    .order("access_until", { ascending: false }).limit(1).maybeSingle();
  const granted = error ? null : data?.access_until ?? null;
  const coupon = await getCouponAccess(db, clerkId, now);
  if (!granted || !coupon) return granted || coupon;
  return Date.parse(coupon) > Date.parse(granted) ? coupon : granted;
}
