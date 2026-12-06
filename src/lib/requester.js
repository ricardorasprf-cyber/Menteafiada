import { currentUser } from "@clerk/nextjs/server";

// Identifica quem faz a requisição e o papel gravado na conta do Clerk.
// O token de sessão não traz publicMetadata sem configuração extra no Clerk,
// por isso o papel é lido da conta (currentUser), e não de sessionClaims.
export async function getRequester() {
  const user = await currentUser();
  return { userId: user?.id ?? null, role: user?.publicMetadata?.role ?? null };
}
