import { clerkClient, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getPaymentsDatabase, isInstitutionalPixEnabled } from "@/lib/pixCheckout";

const panelPath = "/dashboard/manager";
const messages = {
  invited: "Convite reservado. Compartilhe o link do painel com o educador.",
  revoked: "Vaga liberada.",
  accepted: "Licença de educador ativada. Você já pode acessar os recursos da plataforma.",
  already_invited: "Este endereço já tem uma vaga reservada na escola.",
  already_assigned: "Esta conta já tem uma licença na escola.",
  inactive: "A assinatura da escola precisa estar ativa.",
  full: "As cinco vagas estão ocupadas. Libere uma para enviar outro convite.",
  other_school: "Esta conta está vinculada a outra escola.",
  unavailable: "O convite está indisponível.",
  invalid_email: "Informe um e-mail válido.",
  forbidden: "Esta ação não está disponível para sua conta.",
  error: "Não foi possível concluir a ação. Tente novamente.",
};

function verifiedEmail(user) {
  const address = user?.primaryEmailAddress;
  if (address?.verification?.status === "verified") {
    return address.emailAddress.trim().toLowerCase();
  }
  return null;
}

async function manageSeat(formData) {
  "use server";

  const user = isInstitutionalPixEnabled() ? await currentUser() : null;
  if (!user) redirect(panelPath + "?result=forbidden");
  const db = getPaymentsDatabase();
  const manager = await db.from("organizations").select("id").eq("manager_id", user.id).maybeSingle();
  if (!manager.data || manager.error) redirect(panelPath + "?result=forbidden");

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const revoke = formData.get("revoke");
  if (revoke !== null && !/^[1-5]$/.test(String(revoke))) redirect(panelPath + "?result=error");
  if (revoke === null && email === verifiedEmail(user)) redirect(panelPath + "?result=forbidden");

  const result = await db.rpc("manage_institutional_educator_seat", {
    p_organization_id: manager.data.id,
    p_manager: user.id,
    p_email: revoke === null ? email : null,
    p_revoke_seat: revoke === null ? null : Number(revoke),
  });
  redirect(panelPath + "?result=" + (result.error ? "error" : result.data));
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
  const user = isInstitutionalPixEnabled() ? await currentUser() : null;
  const { result } = await searchParams;
  const message = typeof result === "string" && Object.hasOwn(messages, result) ? messages[result] : null;
  if (!user) return <h1 className="p-8 text-2xl font-bold">Painel do Gestor</h1>;

  const database = getPaymentsDatabase();
  const { data: organization, error } = await database.from("organizations")
    .select("id, name").eq("manager_id", user.id).maybeSingle();
  if (error) throw new Error("Dados da escola indisponíveis.");

  if (!organization) {
    const email = verifiedEmail(user);
    const invitations = email ? await database.from("institutional_educator_seats")
      .select("organization_id, organizations(name)").eq("invitation_email", email)
      .is("educator_clerk_id", null) : { data: [] };
    if (invitations.error) throw new Error("Convites indisponíveis.");
    return (
      <main className="mx-auto max-w-2xl space-y-5 px-5 py-10">
        <h1 className="text-2xl font-bold">Convites de escolas</h1>
        {message && <p role="status">{message}</p>}
        {invitations.data.length === 0 && !message && (
          <p>{email ? "Nenhum convite pendente para seu e-mail." : "Confirme seu e-mail principal para ver os convites."}</p>
        )}
        {invitations.data.map((invite) => (
          <form action={acceptSeat} key={invite.organization_id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4">
            <strong>{invite.organizations?.name}</strong>
            <input type="hidden" name="organization" value={invite.organization_id} />
            <button className="rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white">Aceitar convite</button>
          </form>
        ))}
      </main>
    );
  }

  const [access, seats] = await Promise.all([
    database.from("pix_charges").select("access_until, billing_cycle")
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
  const occupied = seats.data.length;
  const active = assignedIds.length;
  const expiry = access.data && new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long", timeZone: "America/Sao_Paulo",
  }).format(new Date(access.data.access_until));

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-5 py-10">
      <header className="rounded-2xl border border-indigo-200 bg-indigo-50 p-6 text-slate-900 sm:p-8">
        <p className="text-sm font-semibold text-indigo-800">Painel do Gestor</p>
        <h1 className="mt-1 text-3xl font-extrabold">{organization.name}</h1>
        <p className="mt-2 text-sm">
          {access.data
            ? `Institucional ${access.data.billing_cycle === "annual" ? "anual" : "mensal"} · Válido até ${expiry}`
            : "Plano Institucional sem vigência"}
        </p>
        <p className="mt-4 font-semibold">{5 - occupied} de 5 vagas disponíveis · {active} atribuídas</p>
      </header>
      {message && <p role="status" className="rounded-lg border border-indigo-300 p-3">{message}</p>}
      {access.data && occupied < 5 && (
        <form action={manageSeat} className="flex flex-wrap items-end gap-3 rounded-xl border p-4">
          <label className="grid min-w-0 flex-1 gap-2 font-semibold">
            E-mail do educador
            <input type="email" name="email" required maxLength={254} className="rounded-lg border bg-transparent px-3 py-2 font-normal" />
          </label>
          <button className="rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white">Adicionar educador</button>
          <p className="basis-full text-sm opacity-75">Depois de reservar a vaga, compartilhe o endereço deste painel com o educador. Ele deve entrar com o e-mail do convite.</p>
        </form>
      )}
      <section aria-labelledby="seats" className="rounded-xl border">
        <h2 id="seats" className="px-5 py-4 text-lg font-bold">Licenças de educadores</h2>
        <ol className="divide-y">
          {Array.from({ length: 5 }, (_, index) => {
            const number = index + 1;
            const seat = seats.data.find(({ seat_number }) => seat_number === number);
            const educator = directory.get(seat?.educator_clerk_id);
            const email = educator?.primaryEmailAddress?.emailAddress ?? seat?.invitation_email;
            const status = seat?.educator_clerk_id
              ? (access.data ? "Ativa" : "Suspensa")
              : seat ? (access.data ? "Convite pendente" : "Convite suspenso") : "Disponível";
            return (
              <li key={number} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="font-semibold">Vaga {number} · {status}</p>
                  {seat && <p className="break-all text-sm opacity-80">{[educator?.fullName, email].filter(Boolean).join(" · ") || "Educador vinculado"}</p>}
                </div>
                {seat && (
                  <form action={manageSeat}>
                    <button name="revoke" value={number} className="rounded-lg border px-3 py-2 text-sm font-semibold">
                      {seat.educator_clerk_id ? "Revogar licença" : "Cancelar convite"}
                    </button>
                  </form>
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </main>
  );
}
