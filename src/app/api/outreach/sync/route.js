// Sincronização da extensão Copiloto de Conversa com o site (token próprio, sem login do Clerk).
// GET: fila de próximos contatos e catálogo. POST: conversas, situação e eventos registrados no WhatsApp.
import { getServiceDatabase } from "@/lib/serverPlan";
import { PROSPECT_FIELDS, cleanSyncContact, outreachQueue, syncTokenMatches } from "@/lib/outreach";
import { dueTrialMessages } from "@/lib/trials";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "no-store" };

export async function GET(request) {
  if (!syncTokenMatches(request.headers.get("authorization"))) return new Response(null, { status: 401 });
  const db = getServiceDatabase();
  if (!db) return new Response(null, { status: 503 });
  try {
    const { data, error } = await db.from("outreach_prospects").select(PROSPECT_FIELDS)
      .not("status", "in", "(assinou,nao_quer)").eq("opt_out", false)
      .order("stars", { ascending: false }).limit(3000);
    if (error) throw error;
    const queue = outreachQueue(data).map((p) => ({ phone: p.phone, priority: p.priority, reason: p.reason }));
    const catalog = data.map((p) => ({
      phone: p.phone, org: p.org, name: p.name, segment: p.segment, city: p.city, uf: p.uf, site: p.site,
      stars: p.stars, reasons: p.rating_reasons, tools: p.tools, status: p.status, notes: p.notes,
    }));
    // Mensagens do teste de 15 dias que já estão na hora (o envio é feito com o clique na extensão).
    const { data: grants, error: grantsError } = await db.from("trial_grants")
      .select("id, prospect_id, status, decided_at, access_until, messages_sent")
      .eq("status", "approved").gt("access_until", new Date().toISOString());
    if (grantsError) throw grantsError;
    const phoneOf = new Map(data.map((p) => [p.id, p.phone]));
    const trialMessages = grants.flatMap((g) => phoneOf.has(g.prospect_id)
      ? dueTrialMessages(g).map((m) => ({ ...m, phone: phoneOf.get(g.prospect_id) }))
      : []);
    return Response.json({ catalog, queue, trialMessages }, { headers: noStore });
  } catch {
    return new Response(null, { status: 503 });
  }
}

export async function POST(request) {
  if (!syncTokenMatches(request.headers.get("authorization"))) return new Response(null, { status: 401 });
  const db = getServiceDatabase();
  if (!db) return new Response(null, { status: 503 });
  const body = await request.json().catch(() => null);
  const contacts = Array.isArray(body?.contacts) ? body.contacts.slice(0, 50).map(cleanSyncContact).filter(Boolean) : null;
  if (!contacts) return new Response(null, { status: 400 });
  let saved = 0;
  try {
    for (const c of contacts) {
      const now = new Date().toISOString();
      const found = await db.from("outreach_prospects").select("id, status").eq("phone", c.phone).maybeSingle();
      if (found.error) throw found.error;
      let id = found.data?.id;
      if (id) {
        const fields = { ...c.fields };
        // Recusa registrada no site não volta atrás por sincronização.
        if (found.data.status === "nao_quer") delete fields.status;
        const { error } = await db.from("outreach_prospects").update({ ...fields, updated_at: now }).eq("id", id);
        if (error) throw error;
        if (fields.status && fields.status !== found.data.status) {
          await db.from("outreach_events").insert({ prospect_id: id, kind: "status", detail: { from: found.data.status, to: fields.status, by: "extensao" } });
        }
      } else {
        // Contato que chegou pelo WhatsApp sem estar no catálogo.
        const { data, error } = await db.from("outreach_prospects")
          .insert({ phone: c.phone, org: c.fields.name || `WhatsApp ${c.phone}`, rating_reasons: ["Entrou em contato pelo WhatsApp"], ...c.fields })
          .select("id").single();
        if (error) throw error;
        id = data.id;
      }
      if (c.messages.length) {
        const { error } = await db.from("outreach_messages")
          .upsert(c.messages.map((m) => ({ ...m, prospect_id: id })), { onConflict: "prospect_id,wa_message_id", ignoreDuplicates: true });
        if (error) throw error;
      }
      if (c.events.length) {
        const { error } = await db.from("outreach_events").insert(c.events.map((e) => ({ ...e, prospect_id: id })));
        if (error) throw error;
      }
      if (c.trialSent.length) {
        const { data: grant, error } = await db.from("trial_grants").select("id, messages_sent")
          .eq("prospect_id", id).eq("status", "approved").maybeSingle();
        if (error) throw error;
        const fresh = grant ? c.trialSent.filter((t) => !grant.messages_sent?.[t.key]) : [];
        if (fresh.length) {
          const sent = { ...(grant.messages_sent || {}), ...Object.fromEntries(fresh.map((t) => [t.key, t.at])) };
          const { error: updateError } = await db.from("trial_grants").update({ messages_sent: sent }).eq("id", grant.id);
          if (updateError) throw updateError;
          await db.from("outreach_events").insert(fresh.map((t) => ({ prospect_id: id, kind: "trial_message", detail: { key: t.key, at: t.at } })));
        }
      }
      saved++;
    }
    return Response.json({ saved }, { headers: noStore });
  } catch {
    return Response.json({ saved }, { status: 503, headers: noStore });
  }
}
