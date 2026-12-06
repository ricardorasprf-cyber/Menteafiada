import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { getPaymentsDatabase, isInstitutionalPixEnabled } from "@/lib/pixCheckout";

async function getManagerOrganization() {
  if (!isInstitutionalPixEnabled()) return null;
  const { userId } = await auth();
  if (!userId) return null;

  const database = getPaymentsDatabase();
  const { data: organization, error } = await database.from("organizations")
    .select("id, name").eq("manager_id", userId).maybeSingle();
  if (error) throw error;
  return organization ? { database, organization, userId } : null;
}

async function assignSeat(formData) {
  "use server";

  const manager = await getManagerOrganization();
  if (!manager) throw new Error("Acesso ao painel indisponível.");

  const educator = formData.get("educator");
  if (typeof educator !== "string" || !/^user_[A-Za-z0-9]+$/.test(educator)) {
    throw new Error("Selecione um educador da escola.");
  }

  const { data, error } = await manager.database.rpc("assign_institutional_educator", {
    p_organization_id: manager.organization.id,
    p_manager: manager.userId,
    p_educator: educator,
  });
  if (error || !["assigned", "already_assigned"].includes(data)) {
    throw new Error("Não foi possível atribuir a vaga. Confira a vigência e as vagas disponíveis.");
  }
  revalidatePath("/dashboard/manager");
}

export default async function ManagerDashboard() {
  const manager = await getManagerOrganization();
  if (!manager) return <h1 className="p-8 text-2xl font-bold">Painel do Gestor</h1>;

  const { database, organization, userId } = manager;
  const [access, seats, profiles] = await Promise.all([
    database.from("pix_charges").select("access_until")
      .eq("organization_id", organization.id).eq("clerk_id", userId)
      .gt("access_until", new Date().toISOString())
      .order("access_until", { ascending: false }).limit(1).maybeSingle(),
    database.from("institutional_educator_seats").select("educator_clerk_id")
      .eq("organization_id", organization.id),
    database.from("profiles").select("clerk_id")
      .eq("org_id", organization.id).neq("clerk_id", userId),
  ]);
  if (access.error || seats.error || profiles.error) throw new Error("Dados da escola indisponíveis.");

  const assigned = new Set(seats.data.map(({ educator_clerk_id }) => educator_clerk_id));
  const available = profiles.data.filter(({ clerk_id }) => clerk_id && !assigned.has(clerk_id));

  return (
    <main className="mx-auto max-w-3xl space-y-5 p-8">
      <h1 className="text-2xl font-bold">Painel do Gestor</h1>
      <h2 className="text-lg font-semibold">{organization.name}</h2>
      <p>{access.data ? "Plano Institucional ativo" : "Plano Institucional sem vigência"}</p>
      <p>{assigned.size} de 5 vagas atribuídas</p>
      {assigned.size > 0 && (
        <ul className="list-disc pl-5">
          {[...assigned].map((id) => <li key={id}>{id}</li>)}
        </ul>
      )}
      {access.data && assigned.size < 5 && available.length > 0 && (
        <form action={assignSeat} className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1">
            Educador da escola
            <select name="educator" required className="rounded border p-2">
              {available.map(({ clerk_id }) => <option key={clerk_id}>{clerk_id}</option>)}
            </select>
          </label>
          <button className="rounded bg-indigo-700 px-4 py-2 text-white">Atribuir vaga</button>
        </form>
      )}
    </main>
  );
}
