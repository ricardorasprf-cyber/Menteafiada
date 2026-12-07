// Divulgação no painel do proprietário: catálogo, fila de próximos contatos, importação e edição.
import { currentUser } from "@clerk/nextjs/server";
import { getServiceDatabase } from "@/lib/serverPlan";
import {
  OUTREACH_STATUSES, PROSPECT_FIELDS, cleanProspectRow, outreachCounts, outreachQueue,
} from "@/lib/outreach";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store" };

async function isOwner() {
  const user = await currentUser();
  return user?.publicMetadata?.role === "owner";
}

async function loadProspects(db) {
  const rows = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    const { data, error } = await db.from("outreach_prospects").select(PROSPECT_FIELDS)
      .order("stars", { ascending: false }).order("org").range(offset, offset + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) break;
  }
  return rows;
}

export async function GET() {
  if (!await isOwner()) return new Response(null, { status: 403 });
  const db = getServiceDatabase();
  if (!db) return new Response(null, { status: 503 });
  try {
    const prospects = await loadProspects(db);
    const queue = outreachQueue(prospects).map((p) => ({ id: p.id, priority: p.priority, reason: p.reason }));
    return Response.json({ prospects, queue, counts: outreachCounts(prospects) }, { headers: noStore });
  } catch {
    return new Response(null, { status: 503 });
  }
}

// Importação do catálogo: cria os novos e atualiza só os dados de catálogo dos existentes (nunca o histórico).
export async function POST(request) {
  if (!await isOwner()) return new Response(null, { status: 403 });
  const db = getServiceDatabase();
  if (!db) return new Response(null, { status: 503 });
  const body = await request.json().catch(() => null);
  const rows = Array.isArray(body?.rows) ? body.rows.slice(0, 2000) : null;
  if (!rows) return new Response(null, { status: 400 });
  const clean = [];
  const seen = new Set();
  let skipped = 0;
  for (const row of rows) {
    const p = cleanProspectRow(row);
    if (!p || seen.has(p.phone)) { skipped++; continue; }
    seen.add(p.phone);
    clean.push(p);
  }
  try {
    const existing = new Set();
    for (let i = 0; i < clean.length; i += 200) {
      const { data, error } = await db.from("outreach_prospects").select("phone").in("phone", clean.slice(i, i + 200).map((p) => p.phone));
      if (error) throw error;
      data.forEach((r) => existing.add(r.phone));
    }
    const now = new Date().toISOString();
    for (let i = 0; i < clean.length; i += 200) {
      const chunk = clean.slice(i, i + 200).map((p) => ({ ...p, updated_at: now }));
      const { error } = await db.from("outreach_prospects").upsert(chunk, { onConflict: "phone" });
      if (error) throw error;
    }
    const added = clean.filter((p) => !existing.has(p.phone)).length;
    await db.from("outreach_events").insert({ kind: "import", detail: { added, updated: clean.length - added, skipped, source: text(body?.source) } });
    return Response.json({ added, updated: clean.length - added, skipped }, { headers: noStore });
  } catch {
    return new Response(null, { status: 503 });
  }
}

function text(value) {
  return String(value ?? "").slice(0, 200) || null;
}

// Edição pelo proprietário: situação, estrelas, anotações e próximo passo.
export async function PATCH(request) {
  if (!await isOwner()) return new Response(null, { status: 403 });
  const db = getServiceDatabase();
  if (!db) return new Response(null, { status: 503 });
  const body = await request.json().catch(() => null);
  if (typeof body?.id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.id)) return new Response(null, { status: 400 });
  const patch = {};
  if (body.status !== undefined) {
    if (!OUTREACH_STATUSES.includes(body.status)) return new Response(null, { status: 400 });
    patch.status = body.status;
    if (body.status === "nao_quer") patch.opt_out = true;
  }
  if (body.stars !== undefined) {
    const stars = Number(body.stars);
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) return new Response(null, { status: 400 });
    patch.stars = stars;
  }
  if (body.notes !== undefined) patch.notes = String(body.notes ?? "").slice(0, 2000) || null;
  if (body.next_step !== undefined) patch.next_step = String(body.next_step ?? "").slice(0, 300) || null;
  if (!Object.keys(patch).length) return new Response(null, { status: 400 });
  try {
    const { data, error } = await db.from("outreach_prospects")
      .update({ ...patch, updated_at: new Date().toISOString() }).eq("id", body.id).select(PROSPECT_FIELDS).maybeSingle();
    if (error) throw error;
    if (!data) return new Response(null, { status: 404 });
    await db.from("outreach_events").insert({ prospect_id: body.id, kind: "edit", detail: { ...patch, by: "owner" } });
    return Response.json({ prospect: data }, { headers: noStore });
  } catch {
    return new Response(null, { status: 503 });
  }
}
