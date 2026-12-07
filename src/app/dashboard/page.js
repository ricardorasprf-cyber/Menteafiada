// Central do jogador: destino depois do login, com foco em jogar
// (salas abertas, Arena, ranking, partidas recentes e conquistas).
// Os painéis de gestão continuam pelos links do menu da conta.
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import PlayerHub from "./PlayerHub";

export const dynamic = "force-dynamic";

export default async function DashboardHome() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  return <PlayerHub />;
}
