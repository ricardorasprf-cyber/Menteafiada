import "server-only";
import { clerkClient, currentUser } from "@clerk/nextjs/server";
import { getPaymentsDatabase } from "@/lib/pixCheckout";

const defaultSeatLimit = 5;
const pageSize = 500;

async function readRows(query) {
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await query.range(offset, offset + pageSize - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

async function readDirectory(ids) {
  const uniqueIds = [...new Set(ids.filter(Boolean))];
  if (!uniqueIds.length) return new Map();
  const { users } = await clerkClient();
  const directory = new Map();
  for (let offset = 0; offset < uniqueIds.length; offset += 100) {
    const userId = uniqueIds.slice(offset, offset + 100);
    const { data } = await users.getUserList({ userId, limit: userId.length });
    for (const user of data) {
      directory.set(user.id, {
        name: user.fullName || null,
        email: user.primaryEmailAddress?.emailAddress ?? null,
      });
    }
  }
  return directory;
}

async function readOrganizations(db) {
  const fields = "id::text, name, manager_id";
  const query = (columns) => readRows(db.from("organizations").select(columns).order("id"));
  try {
    return await query(fields + ", educator_seat_limit");
  } catch (error) {
    if (error?.code !== "42703" || !error.message?.includes("educator_seat_limit")) throw error;
    return query(fields);
  }
}

export async function loadOwnerInstitutions() {
  const user = await currentUser();
  if (!user) return { state: "signedOut" };
  if (user.publicMetadata?.role !== "owner") return { state: "forbidden" };

  try {
    const db = getPaymentsDatabase();
    const organizations = await readOrganizations(db);
    if (!organizations.length) return { state: "ready", institutions: [] };

    const [seats, charges] = await Promise.all([
      readRows(db.from("institutional_educator_seats")
        .select("organization_id::text, seat_number, educator_clerk_id, invitation_email")
        .order("organization_id").order("seat_number")),
      readRows(db.from("pix_charges").select("organization_id::text, clerk_id, access_until, source")
        .eq("plan_id", "manager").not("organization_id", "is", null).not("access_until", "is", null)
        .order("access_until", { ascending: false }).order("reference")),
    ]);
    const directory = await readDirectory([
      ...organizations.map(({ manager_id }) => manager_id),
      ...seats.map(({ educator_clerk_id }) => educator_clerk_id),
    ]);
    const managerByInstitution = new Map(organizations.map(({ id, manager_id }) => [String(id), manager_id]));
    const accessByInstitution = new Map();
    for (const charge of charges) {
      const id = String(charge.organization_id);
      if (managerByInstitution.get(id) === charge.clerk_id && !accessByInstitution.has(id)) {
        accessByInstitution.set(id, charge);
      }
    }
    const seatsByInstitution = new Map();
    for (const seat of seats) {
      const id = String(seat.organization_id);
      const list = seatsByInstitution.get(id) ?? [];
      list.push(seat);
      seatsByInstitution.set(id, list);
    }

    const now = Date.now();
    const institutions = organizations.map(({ id, name, manager_id, educator_seat_limit }) => {
      const key = String(id);
      const hasSeatLimit = Number.isInteger(educator_seat_limit) &&
        educator_seat_limit >= defaultSeatLimit && educator_seat_limit <= 100;
      const seatLimit = hasSeatLimit ? educator_seat_limit : defaultSeatLimit;
      const canExpand = hasSeatLimit && /^[1-9]\d{0,17}$/.test(key);
      const access = accessByInstitution.get(key);
      const accessUntil = access?.access_until ?? null;
      const status = !accessUntil ? "none" : Date.parse(accessUntil) > now ? "active" : "expired";
      const members = (seatsByInstitution.get(key) ?? []).map((seat) => {
        const account = directory.get(seat.educator_clerk_id);
        return {
          number: seat.seat_number,
          name: account?.name ?? null,
          email: account?.email ?? seat.invitation_email ?? null,
          invitedEmail: seat.invitation_email,
          status: !seat.educator_clerk_id ? "pending" : status === "active" ? "active" : "inactive",
        };
      });
      return {
        id: key,
        name,
        hasManager: Boolean(manager_id),
        manager: directory.get(manager_id) ?? null,
        accessUntil,
        source: access?.source ?? null,
        status,
        seatLimit,
        canExpand,
        members,
        occupied: members.filter((member) => member.status !== "pending").length,
        pending: members.filter((member) => member.status === "pending").length,
        available: Math.max(0, seatLimit - members.length),
      };
    });
    return { state: "ready", institutions };
  } catch {
    return { state: "unavailable" };
  }
}
