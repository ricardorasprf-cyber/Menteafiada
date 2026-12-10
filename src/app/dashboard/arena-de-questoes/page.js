// Arena de Questões: treino por tema com as questões oficiais (Aluno Pro sem limite; Explorador 10 por dia).
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import PracticeArena from "./PracticeArena";

export const dynamic = "force-dynamic";

export default async function PracticeArenaPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  return <PracticeArena />;
}
