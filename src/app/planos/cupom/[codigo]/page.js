// Página do cupom de parceiro: /planos/cupom/CODIGO (pública; o uso exige conta).
import { getServiceDatabase } from "@/lib/serverPlan";
import { findActivePartner, normalizeCode } from "@/lib/partnerCoupons";
import CouponRedeem from "./CouponRedeem";

export const dynamic = "force-dynamic";
export const metadata = { title: "Cupom de teste", robots: { index: false, follow: false } };

export default async function CouponPage({ params }) {
  const { codigo } = await params;
  const code = normalizeCode(decodeURIComponent(codigo || ""));
  let partner = null;
  try {
    const db = getServiceDatabase();
    partner = db && code ? await findActivePartner(db, code) : null;
  } catch {
    partner = null;
  }
  return <CouponRedeem code={code} valid={Boolean(partner)} partnerName={partner?.name ?? ""} days={partner?.trial_days ?? 15} />;
}
