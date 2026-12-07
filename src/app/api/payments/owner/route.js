import { currentUser } from "@clerk/nextjs/server";
import { getPaymentsDatabase } from "@/lib/pixCheckout";

async function isOwner() {
  return (await currentUser())?.publicMetadata?.role === "owner";
}

export async function GET() {
  if (!await isOwner()) return new Response(null, { status: 403 });
  const database = getPaymentsDatabase();
  const { data, error } = await database.from("payment_transactions")
    .select("*").order("paid_at", { ascending: false }).limit(200);
  if (error) return new Response(null, { status: 503 });
  const activeAccess = new Map();
  const cutoff = new Date().toISOString();
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data: charges, error: accessError } = await database.from("pix_charges")
      .select("clerk_id, payer_name, payer_email, plan_id, access_until, organization_id, source")
      .gt("access_until", cutoff)
      .order("access_until", { ascending: false })
      .order("reference")
      .range(offset, offset + pageSize - 1);
    if (accessError) return new Response(null, { status: 503 });
    for (const charge of charges) {
      const current = activeAccess.get(charge.clerk_id);
      // A linha mais longa define a data; a liberação manual vigente é marcada mesmo se um Pix vier depois.
      if (!current) activeAccess.set(charge.clerk_id, { ...charge, owner_grant: charge.source === "owner_grant" });
      else if (charge.source === "owner_grant") current.owner_grant = true;
    }
    if (charges.length < pageSize) break;
  }

  const schoolIds = [...new Set([...activeAccess.values()].flatMap((access) => access.organization_id ? [access.organization_id] : []))];
  if (schoolIds.length) {
    const { data: schools, error: schoolError } = await database.from("organizations")
      .select("id, name").in("id", schoolIds);
    if (!schoolError) {
      const names = new Map(schools.map((school) => [school.id, school.name]));
      for (const access of activeAccess.values()) access.school_name = names.get(access.organization_id) ?? null;
    }
  }

  return Response.json({ transactions: data, pixAccess: [...activeAccess.values()] });
}

export async function PATCH(request) {
  if (!await isOwner()) return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!["free", "student_pro", "creator_pro", "institutional"].includes(body?.id)) {
    return new Response(null, { status: 400 });
  }
  const values = {};
  for (const field of ["regular_monthly_price", "monthly_price", "annual_monthly_price"]) {
    if (!validPrice(body[field])) return new Response(null, { status: 400 });
    values[field] = body[field];
  }
  if (body.id === "creator_pro") {
    if (body.annual_total_price !== null && !validPrice(body.annual_total_price)) {
      return new Response(null, { status: 400 });
    }
    values.annual_total_price = body.annual_total_price;
  }
  const { data, error } = await getPaymentsDatabase().from("subscription_plans")
    .update({ ...values, updated_at: new Date().toISOString() }).eq("id", body.id).select("id").maybeSingle();
  if (error || !data) return new Response(null, { status: 503 });
  return Response.json({ saved: true });
}

function validPrice(value) {
  return typeof value === "number" && value >= 0 && /^\d{1,8}(\.\d{1,2})?$/.test(String(value));
}
