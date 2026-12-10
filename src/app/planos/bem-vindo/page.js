// Boas-vindas depois do pagamento: confere no servidor o plano pago e mostra o que ele libera.
// Não confia no endereço: sem cobrança paga e vigente, volta para /planos.
import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getPixEntitlement } from "@/lib/pixCheckout";
import { welcomePlanKey } from "@/lib/planWelcome";
import WelcomePlan from "./WelcomePlan";

export const dynamic = "force-dynamic";

export default async function PlanWelcomePage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  const entitlement = await getPixEntitlement(user.id).catch(() => null);
  const planKey = welcomePlanKey(entitlement?.plan_id);
  if (!planKey) redirect("/planos");
  return (
    <WelcomePlan
      planKey={planKey}
      accessUntil={entitlement.access_until}
      name={user.firstName || user.username || ""}
    />
  );
}
