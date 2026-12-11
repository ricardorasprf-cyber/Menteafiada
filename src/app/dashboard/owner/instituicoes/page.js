import { notFound, redirect } from "next/navigation";
import OwnerInstitutions from "./OwnerInstitutions";
import { loadOwnerInstitutions } from "./data";

export const dynamic = "force-dynamic";

export default async function OwnerInstitutionsPage() {
  const result = await loadOwnerInstitutions();
  if (result.state === "signedOut") redirect("/sign-in");
  if (result.state === "forbidden") notFound();

  return <OwnerInstitutions institutions={result.institutions} unavailable={result.state === "unavailable"} />;
}
