import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  cleanPartnerInput, couponAccessUntil, couponEligibility, normalizeCode, partnerReport, redeemCoupon,
} from "../../src/lib/partnerCoupons.js";
import { plansCopy } from "../../src/locales/plansCopy.js";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

// Banco falso: cada tabela responde a count/maybeSingle/insert com os dados do teste.
function fakeDb({ counts = {}, partner = null, insertError = null, inserted = [] } = {}) {
  return {
    from(table) {
      const q = {
        select() { return q; }, eq() { return q; }, not() { return q; }, gt() { return q; }, order() { return q; }, limit() { return q; },
        maybeSingle: async () => ({ data: table === "partners" ? partner : null, error: null }),
        insert: async (row) => { inserted.push({ table, row }); return { error: insertError }; },
        then: (resolve) => resolve({ count: counts[table] || 0, error: null }),
      };
      return q;
    },
  };
}

test("código do cupom: maiúsculas, sem acento e só letras e números", () => {
  assert.equal(normalizeCode(" prof-sâm "), "PROFSAM");
  assert.equal(normalizeCode("ab"), "");
  assert.equal(normalizeCode("A".repeat(21)), "");
});

test("cadastro do parceiro valida nome, código e percentual", () => {
  assert.deepEqual(cleanPartnerInput({ name: "Prof. Sam", code: "profsam", commission_pct: 30 }), { name: "Prof. Sam", code: "PROFSAM", commission_pct: 30 });
  assert.equal(cleanPartnerInput({ name: "X", code: "PROFSAM" }), null);
  assert.equal(cleanPartnerInput({ name: "Prof", code: "PROFSAM", commission_pct: 120 }), null);
  assert.deepEqual(cleanPartnerInput({ active: false }, { partial: true }), { active: false });
});

test("o teste do cupom dura 15 dias", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  assert.equal(couponAccessUntil(now, 15), "2026-12-25T12:00:00.000Z");
});

test("só usa quem nunca pagou, nunca testou e nunca usou cupom", async () => {
  assert.equal(await couponEligibility(fakeDb(), "user_a", "free"), null);
  assert.equal(await couponEligibility(fakeDb(), "user_a", "student_pro"), null);
  assert.equal(await couponEligibility(fakeDb({ counts: { partner_redemptions: 1 } }), "user_a", "free"), "already_redeemed");
  assert.equal(await couponEligibility(fakeDb({ counts: { payment_transactions: 1 } }), "user_a", "free"), "already_paid");
  assert.equal(await couponEligibility(fakeDb({ counts: { pix_charges: 1 } }), "user_a", "free"), "already_paid");
  assert.equal(await couponEligibility(fakeDb({ counts: { trial_grants: 1 } }), "user_a", "free"), "already_trial");
  assert.equal(await couponEligibility(fakeDb(), "user_a", "creator_pro"), "has_plan");
});

test("resgate: cupom inativo é recusado; uso duplicado vira already_redeemed", async () => {
  assert.deepEqual(await redeemCoupon(fakeDb({ partner: { id: "p1", active: false, trial_days: 15 } }), { clerkId: "user_a", code: "PROFSAM", planKey: "free" }), { ok: false, reason: "invalid_code" });
  const inserted = [];
  const ok = await redeemCoupon(fakeDb({ partner: { id: "p1", name: "Sam", active: true, trial_days: 15 }, inserted }), { clerkId: "user_a", email: "A@X.COM", code: "profsam", planKey: "free", now: new Date("2026-12-10T00:00:00Z") });
  assert.equal(ok.ok, true);
  assert.equal(ok.accessUntil, "2026-12-25T00:00:00.000Z");
  assert.equal(inserted[0].row.email, "a@x.com");
  const dup = await redeemCoupon(fakeDb({ partner: { id: "p1", active: true, trial_days: 15 }, insertError: { code: "23505" } }), { clerkId: "user_a", code: "PROFSAM", planKey: "free" });
  assert.deepEqual(dup, { ok: false, reason: "already_redeemed" });
});

test("comissão: 30% do primeiro pagamento depois do cupom (mensal ou anual); estorno não paga", () => {
  const partners = [{ id: "p1", commission_pct: 30 }];
  const r = (id, clerk, extra = {}) => ({ id, partner_id: "p1", clerk_id: clerk, redeemed_at: "2026-12-01T00:00:00Z", access_until: "2026-12-16T00:00:00Z", ...extra });
  const redemptions = [r("r1", "user_anual"), r("r2", "user_mensal"), r("r3", "user_estorno"), r("r4", "user_teste"), r("r5", "user_antes"), r("r6", "user_paga", { commission_paid_at: "2026-12-20T00:00:00Z", commission_paid_amount: 15 })];
  const transactions = [
    { clerk_id: "user_anual", gross_amount: "359.90", status: "approved", paid_at: "2026-12-05T00:00:00Z", billing_cycle: "annual" },
    { clerk_id: "user_anual", gross_amount: "359.90", status: "approved", paid_at: "2027-12-05T00:00:00Z", billing_cycle: "annual" },
    { clerk_id: "user_mensal", gross_amount: "39.90", status: "approved", paid_at: "2026-12-10T00:00:00Z", billing_cycle: "monthly" },
    { clerk_id: "user_estorno", gross_amount: "39.90", status: "refunded", paid_at: "2026-12-10T00:00:00Z", billing_cycle: "monthly" },
    { clerk_id: "user_antes", gross_amount: "39.90", status: "approved", paid_at: "2026-11-01T00:00:00Z", billing_cycle: "monthly" },
    { clerk_id: "user_paga", gross_amount: "50.00", status: "approved", paid_at: "2026-12-03T00:00:00Z", billing_cycle: "monthly" },
  ];
  const { partners: [p], uses } = partnerReport(partners, redemptions, transactions, Date.parse("2026-12-10T12:00:00Z"));
  const by = Object.fromEntries(uses.map((u) => [u.clerk_id, u]));
  assert.equal(by.user_anual.commission, 107.97);
  assert.equal(by.user_mensal.commission, 11.97);
  assert.equal(by.user_estorno.state, "refunded");
  assert.equal(by.user_estorno.commission, 0);
  assert.equal(by.user_teste.state, "trial");
  assert.equal(by.user_antes.state, "trial");
  assert.equal(p.subscribed, 3);
  assert.equal(p.commissionDue, 119.94);
  assert.equal(p.commissionPaid, 15);
});

test("teste do cupom conta como teste do Educador Pro e o painel tem a aba Parceiros", () => {
  assert.match(read("src/lib/trials.js"), /getCouponAccess\(db, clerkId, now\)/);
  assert.match(read("src/app/dashboard/owner/page.js"), /currentSection === "parceiros" \? \(\s*<PartnersPanel \/>/);
  assert.match(read("src/app/api/admin/partners/route.js"), /publicMetadata\?\.role === "owner"/);
  assert.match(read("supabase/migrations/20261215120000_partner_coupons.sql"), /clerk_id text not null unique/);
});

test("textos do cupom existem nos 4 idiomas", () => {
  for (const [key, value] of Object.entries(plansCopy).filter(([k]) => k.startsWith("coupon_"))) {
    assert.equal(value.length, 4, key);
    assert.ok(value.every((v) => typeof v === "string" && v.trim()), key);
  }
});
