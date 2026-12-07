// Sincronização da extensão Copiloto de Conversa com o site (token próprio, sem login do Clerk).
// GET: fila de próximos contatos e catálogo. POST: conversas, situação e eventos registrados no WhatsApp.
import { getServiceDatabase } from "@/lib/serverPlan";
import { PROSPECT_FIELDS, cleanSyncContact, outreachQueue, syncTokenMatches } from "@/lib/outreach";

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
    return Response.json({ catalog, queue }, { headers: noStore });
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
      saved++;
    }
    return Response.json({ saved }, { headers: noStore });
  } catch {
    return Response.json({ saved }, { status: 503, headers: noStore });
  }
}
