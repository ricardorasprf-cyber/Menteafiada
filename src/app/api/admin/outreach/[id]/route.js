// Conversa completa de um prospect (mensagens e eventos) para auditoria no painel do proprietário.
import { currentUser } from "@clerk/nextjs/server";
import { getServiceDatabase } from "@/lib/serverPlan";
import { PROSPECT_FIELDS } from "@/lib/outreach";

export const dynamic = "force-dynamic";

export async function GET(_request, { params }) {
  const user = await currentUser();
  if (user?.publicMetadata?.role !== "owner") return new Response(null, { status: 403 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) return new Response(null, { status: 400 });
  const db = getServiceDatabase();
  if (!db) return new Response(null, { status: 503 });
  try {
    const [prospect, messages, events] = await Promise.all([
      db.from("outreach_prospects").select(PROSPECT_FIELDS).eq("id", id).maybeSingle(),
      db.from("outreach_messages").select("id, wa_message_id, direction, body, auto, wa_time, recorded_at").eq("prospect_id", id).order("id").limit(1000),
      db.from("outreach_events").select("id, kind, detail, created_at").eq("prospect_id", id).order("created_at", { ascending: false }).limit(200),
    ]);
    if (prospect.error || messages.error || events.error) throw new Error("db");
    if (!prospect.data) return new Response(null, { status: 404 });
    return Response.json(
      { prospect: prospect.data, messages: messages.data, events: events.data },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return new Response(null, { status: 503 });
  }
}
