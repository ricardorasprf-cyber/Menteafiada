/**
 * Painel do Gestor (plano Institucional): o gestor administra a escola e as
 * licenças de Educador Pro por e-mail (5 por padrão; o proprietário pode ampliar o limite
 * da escola em organizations.educator_seat_limit); convidados aceitam o convite aqui.
 * Os dados e as ações ficam no servidor; o texto é traduzido em ManagerPanel.
 */
import { clerkClient, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getPaymentsDatabase, isInstitutionalPixEnabled } from "@/lib/pixCheckout";
import ManagerPanel from "./ManagerPanel";

export const dynamic = "force-dynamic";

const panelPath = "/dashboard/manager";
const results = new Set([
  "invited", "revoked", "accepted", "renamed", "already_invited", "already_assigned", "inactive",
  "full", "other_school", "unavailable", "invalid_email", "invalid_name", "self_invite", "forbidden", "error",
]);

function verifiedEmail(user) {
  const address = user?.primaryEmailAddress;
  return address?.verification?.status === "verified" ? address.emailAddress.trim().toLowerCase() : null;
}

function daysUntil(date) {
  return date ? Math.max(0, Math.ceil((new Date(date) - Date.now()) / 86_400_000)) : 0;
}

const DEFAULT_SEAT_LIMIT = 5;

// Escola do gestor com o limite de vagas. Sem a coluna (migração ainda não aplicada), vale o padrão.
async function readManagedOrganization(database, managerId, columns) {
  const query = (fields) => database.from("organizations").select(fields).eq("manager_id", managerId).maybeSingle();
  let result = await query(columns + ", educator_seat_limit");
  if (result.error?.code === "42703") result = await query(columns);
  if (result.error || !result.data) return result;
  const seatLimit = Number(result.data.educator_seat_limit);
  return { ...result, data: { ...result.data, seatLimit: Number.isInteger(seatLimit) && seatLimit >= DEFAULT_SEAT_LIMIT ? seatLimit : DEFAULT_SEAT_LIMIT } };
}

async function managedOrganization(user) {
  const { data, error } = await readManagedOrganization(getPaymentsDatabase(), user.id, "id");
  return error ? null : data;
}

async function manageSeat(formData) {
  "use server";
  const user = isInstitutionalPixEnabled() ? await currentUser() : null;
  const organization = user && await managedOrganization(user);
  if (!organization) redirect(panelPath + "?result=forbidden");

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const revoke = formData.get("revoke");
  const revokeSeat = revoke === null ? null : Number(revoke);
  if (revoke !== null && (!/^\d{1,3}$/.test(String(revoke)) || revokeSeat < 1 || revokeSeat > organization.seatLimit)) {
    redirect(panelPath + "?result=error");
  }
  // O gestor já tem os recursos de Educador Pro pelo próprio plano; as vagas são dos membros.
  if (revoke === null && email === verifiedEmail(user)) redirect(panelPath + "?result=self_invite");

  const result = await getPaymentsDatabase().rpc("manage_institutional_educator_seat", {
    p_organization_id: organization.id,
    p_manager: user.id,
    p_email: revoke === null ? email : null,
    p_revoke_seat: revokeSeat,
  });
  redirect(panelPath + "?result=" + (result.error ? "error" : result.data));
}

async function renameSchool(formData) {
  "use server";
  const user = isInstitutionalPixEnabled() ? await currentUser() : null;
  const organization = user && await managedOrganization(user);
  if (!organization) redirect(panelPath + "?result=forbidden");
  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 120) redirect(panelPath + "?result=invalid_name");
  const { error } = await getPaymentsDatabase().from("organizations")
    .update({ name }).eq("id", organization.id).eq("manager_id", user.id);
  redirect(panelPath + "?result=" + (error ? "error" : "renamed"));
}

async function acceptSeat(formData) {
  "use server";
  const user = isInstitutionalPixEnabled() ? await currentUser() : null;
  const email = verifiedEmail(user);
  const organizationId = String(formData.get("organization") ?? "");
  if (!email || !/^\d{1,19}$/.test(organizationId)) redirect(panelPath + "?result=forbidden");
  const result = await getPaymentsDatabase().rpc("accept_institutional_educator_seat", {
    p_organization_id: organizationId,
    p_email: email,
    p_educator: user.id,
  });
  redirect(panelPath + "?result=" + (result.error ? "error" : result.data));
}

export default async function ManagerDashboard({ searchParams }) {
  const { result } = await searchParams;
  const message = typeof result === "string" && results.has(result) ? result : null;
  const actions = { manageSeat, renameSchool, acceptSeat };

  if (!isInstitutionalPixEnabled()) return <ManagerPanel view="unavailable" actions={actions} />;
  const user = await currentUser();
  if (!user) redirect("/sign-in");

  const database = getPaymentsDatabase();
  const { data: organization, error } = await readManagedOrganization(database, user.id, "id, name");
  if (error) throw new Error("Dados da escola indisponíveis.");

  if (!organization) {
    const email = verifiedEmail(user);
    const invitations = email ? await database.from("institutional_educator_seats")
      .select("organization_id, organizations(name)").eq("invitation_email", email)
      .is("educator_clerk_id", null) : { data: [] };
    if (invitations.error) throw new Error("Convites indisponíveis.");
    return (
      <ManagerPanel view="invitations" actions={actions} message={message} hasVerifiedEmail={Boolean(email)}
        invitations={invitations.data.map((invite) => ({
          organizationId: String(invite.organization_id), name: invite.organizations?.name ?? "",
        }))} />
    );
  }

  const [access, seats] = await Promise.all([
    database.from("pix_charges").select("access_until, billing_cycle, source")
      .eq("organization_id", organization.id).eq("clerk_id", user.id)
      .gt("access_until", new Date().toISOString())
      .order("access_until", { ascending: false }).limit(1).maybeSingle(),
    database.from("institutional_educator_seats").select("seat_number, educator_clerk_id, invitation_email")
      .eq("organization_id", organization.id),
  ]);
  if (access.error || seats.error) throw new Error("Dados da escola indisponíveis.");

  const assignedIds = seats.data.flatMap((seat) => seat.educator_clerk_id ? [seat.educator_clerk_id] : []);
  const directory = assignedIds.length ? await (await clerkClient()).users.getUserList({ userId: assignedIds })
    .then(({ data }) => new Map(data.map((educator) => [educator.id, educator])))
    .catch(() => new Map()) : new Map();

  const seatList = Array.from({ length: organization.seatLimit }, (_, index) => {
    const number = index + 1;
    const seat = seats.data.find(({ seat_number }) => seat_number === number);
    const educator = directory.get(seat?.educator_clerk_id);
    return {
      number,
      state: !seat ? "free" : seat.educator_clerk_id ? "active" : "pending",
      name: educator?.fullName ?? null,
      email: educator?.primaryEmailAddress?.emailAddress ?? seat?.invitation_email ?? null,
    };
  });

  return (
    <ManagerPanel view="manager" actions={actions} message={message} school={organization.name}
      accessUntil={access.data?.access_until ?? null}
      daysLeft={daysUntil(access.data?.access_until)}
      billingCycle={access.data?.source === "owner_grant" ? "granted" : access.data?.billing_cycle ?? null}
      managerName={user.fullName ?? user.primaryEmailAddress?.emailAddress ?? ""} seats={seatList} />
  );
}
