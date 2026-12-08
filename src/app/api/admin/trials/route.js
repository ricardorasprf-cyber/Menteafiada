// Testes de 15 dias do Educador Pro (painel do proprietário).
// GET: pedidos pendentes, testes vigentes e respostas dos contatos em teste (feedback).
// POST: approve | reject | approve_all | link. Só o proprietário.
import { currentUser } from "@clerk/nextjs/server";
import { getServiceDatabase } from "@/lib/serverPlan";
import { TRIAL_DAYS, syncTrialRequests, trialAccessUntil } from "@/lib/trials";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store" };
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const CLERK_ID = /^user_[A-Za-z0-9]+$/;

async function getOwner() {
  const user = await currentUser();
  return user?.publicMetadata?.role === "owner" ? user : null;
}

const GRANT_FIELDS = "id, prospect_id, clerk_id, email, status, requested_at, decided_at, access_until, messages_sent";

async function withProspects(db, grants) {
  const ids = [...new Set(grants.map((g) => g.prospect_id).filter(Boolean))];
  const clerkIds = [...new Set(grants.map((g) => g.clerk_id).filter(Boolean))];
  const [prospects, profiles] = await Promise.all([
    ids.length ? db.from("outreach_prospects").select("id, org, name, phone, email").in("id", ids) : { data: [] },
    clerkIds.length ? db.from("profiles").select("clerk_id, name, email").in("clerk_id", clerkIds) : { data: [] },
  ]);
  if (prospects.error || profiles.error) throw prospects.error || profiles.error;
  const prospectOf = new Map(prospects.data.map((p) => [p.id, p]));
  const profileOf = new Map(profiles.data.map((p) => [p.clerk_id, p]));
  return grants.map((g) => ({ ...g, prospect: prospectOf.get(g.prospect_id) ?? null, account: profileOf.get(g.clerk_id) ?? null }));
}

export async function GET() {
  if (!await getOwner()) return new Response(null, { status: 403 });
  const db = getServiceDatabase();
  if (!db) return new Response(null, { status: 503 });
  try {
    await syncTrialRequests(db);
    const now = new Date().toISOString();
    const [pending, active] = await Promise.all([
      db.from("trial_grants").select(GRANT_FIELDS).eq("status", "pending").order("requested_at"),
      db.from("trial_grants").select(GRANT_FIELDS).eq("status", "approved").gt("access_until", now).order("access_until"),
    ]);
    if (pending.error || active.error) throw pending.error || active.error;

    // Feedback: o que os contatos em teste (vigente ou recente) escreveram depois da aprovação.
    const { data: decided, error: decidedError } = await db.from("trial_grants")
      .select("id, prospect_id, decided_at").eq("status", "approved").order("decided_at", { ascending: false }).limit(50);
    if (decidedError) throw decidedError;
    const feedback = [];
    for (const grant of decided.filter((g) => g.prospect_id)) {
      const { data: messages, error } = await db.from("outreach_messages")
        .select("id, body, recorded_at").eq("prospect_id", grant.prospect_id).eq("direction", "in")
        .gte("recorded_at", grant.decided_at).order("id", { ascending: false }).limit(5);
      if (error) throw error;
      messages.forEach((m) => feedback.push({ ...m, grant_id: grant.id, prospect_id: grant.prospect_id }));
    }
    const prospectIds = [...new Set(feedback.map((f) => f.prospect_id))];
    const { data: orgs } = prospectIds.length
      ? await db.from("outreach_prospects").select("id, org, name").in("id", prospectIds)
      : { data: [] };
    const orgOf = new Map((orgs ?? []).map((p) => [p.id, p]));

    return Response.json({
      days: TRIAL_DAYS,
      pending: await withProspects(db, pending.data),
      active: await withProspects(db, active.data),
      feedback: feedback
        .sort((a, b) => String(b.recorded_at).localeCompare(String(a.recorded_at)))
        .slice(0, 50)
        .map((f) => ({ ...f, prospect: orgOf.get(f.prospect_id) ?? null })),
    }, { headers: noStore });
  } catch (error) {
    console.error("[Testes] Falha na leitura:", error?.code, error?.message);
    return new Response(null, { status: 503 });
  }
}

async function approve(db, grant, owner) {
  const now = new Date();
  const { data, error } = await db.from("trial_grants").update({
    status: "approved", decided_at: now.toISOString(), decided_by: owner.id, access_until: trialAccessUntil(now),
  }).eq("id", grant.id).eq("status", "pending").not("clerk_id", "is", null).select(GRANT_FIELDS).maybeSingle();
  if (error) throw error;
  if (data?.prospect_id) {
    await db.from("outreach_events").insert({
      prospect_id: data.prospect_id, kind: "trial_approved",
      detail: { clerk_id: data.clerk_id, access_until: data.access_until, days: TRIAL_DAYS, by: "owner" },
    });
  }
  return data;
}

export async function POST(request) {
  const owner = await getOwner();
  if (!owner) return new Response(null, { status: 403 });
  const db = getServiceDatabase();
  if (!db) return new Response(null, { status: 503 });
  const body = await request.json().catch(() => null);
  const action = body?.action;
  try {
    if (action === "approve_all") {
      const { data: pending, error } = await db.from("trial_grants").select("id, clerk_id")
        .eq("status", "pending").not("clerk_id", "is", null);
      if (error) throw error;
      let approved = 0;
      for (const grant of pending) if (await approve(db, grant, owner)) approved++;
      const { count: withoutAccount } = await db.from("trial_grants").select("id", { count: "exact", head: true })
        .eq("status", "pending").is("clerk_id", null);
      return Response.json({ approved, withoutAccount: withoutAccount ?? 0 }, { headers: noStore });
    }

    if (!UUID.test(String(body?.id || ""))) return new Response(null, { status: 400 });
    const { data: grant, error } = await db.from("trial_grants").select(GRANT_FIELDS).eq("id", body.id).maybeSingle();
    if (error) throw error;
    if (!grant) return new Response(null, { status: 404 });
    if (grant.status !== "pending") return Response.json({ error: "already_decided" }, { status: 409 });

    if (action === "approve") {
      if (!grant.clerk_id) return Response.json({ error: "no_account" }, { status: 409 });
      const data = await approve(db, grant, owner);
      if (!data) return Response.json({ error: "already_decided" }, { status: 409 });
      return Response.json({ grant: data }, { headers: noStore });
    }

    if (action === "reject") {
      const { data, error: rejectError } = await db.from("trial_grants")
        .update({ status: "rejected", decided_at: new Date().toISOString(), decided_by: owner.id })
        .eq("id", grant.id).eq("status", "pending").select(GRANT_FIELDS).maybeSingle();
      if (rejectError) throw rejectError;
      if (data?.prospect_id) {
        await db.from("outreach_events").insert({ prospect_id: data.prospect_id, kind: "trial_rejected", detail: { by: "owner" } });
      }
      return Response.json({ grant: data }, { headers: noStore });
    }

    if (action === "link") {
      if (!CLERK_ID.test(String(body?.clerkId || ""))) return new Response(null, { status: 400 });
      const { data: profile, error: profileError } = await db.from("profiles")
        .select("clerk_id, email").eq("clerk_id", body.clerkId).maybeSingle();
      if (profileError) throw profileError;
      if (!profile) return Response.json({ error: "no_account" }, { status: 404 });
      const { data, error: linkError } = await db.from("trial_grants")
        .update({ clerk_id: profile.clerk_id }).eq("id", grant.id).eq("status", "pending").select(GRANT_FIELDS).maybeSingle();
      if (linkError) throw linkError;
      return Response.json({ grant: data }, { headers: noStore });
    }

    return new Response(null, { status: 400 });
  } catch (error) {
    console.error("[Testes] Falha:", action, error?.code, error?.message);
    return new Response(null, { status: 503 });
  }
}
