"use client";
// Ativação do cupom de parceiro: conta logada ativa o teste do Educador Pro; sem conta, cria ou entra.
import { useState } from "react";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { useTheme } from "@/app/components/ThemeProvider";
import { useLanguage } from "@/contexts/LanguageContext";

const STYLES = {
  "theme-classic": { card: "bg-white border-slate-200 text-slate-900 shadow-lg shadow-slate-200/50", muted: "text-slate-500", sub: "bg-slate-50 border-slate-200" },
  "theme-dark": { card: "bg-slate-900/90 border-slate-800 text-slate-100", muted: "text-slate-400", sub: "bg-slate-950/70 border-slate-800" },
  "theme-synthwave": { card: "bg-[#090d22]/95 border-fuchsia-500/40 text-cyan-50", muted: "text-cyan-300/70", sub: "bg-[#040612]/90 border-cyan-500/30" },
};

const REASONS = {
  invalid_code: "coupon_invalid",
  already_redeemed: "coupon_already_redeemed",
  already_paid: "coupon_already_paid",
  already_trial: "coupon_already_trial",
  has_plan: "coupon_has_plan",
};

export default function CouponRedeem({ code, valid, partnerName, days }) {
  const { isLoaded, isSignedIn } = useUser();
  const { theme } = useTheme();
  const { t, locale } = useLanguage();
  const s = STYLES[theme] || STYLES["theme-classic"];
  const [state, setState] = useState({ busy: false, done: null, error: "" });
  const back = encodeURIComponent(`/planos/cupom/${code}`);

  async function redeem() {
    setState({ busy: true, done: null, error: "" });
    const res = await fetch("/api/coupons/redeem", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (data?.ok) return setState({ busy: false, done: data, error: "" });
    setState({ busy: false, done: null, error: t(REASONS[data?.reason] || "coupon_error") });
  }

  const until = state.done?.accessUntil
    ? new Intl.DateTimeFormat(locale || "pt-BR", { dateStyle: "long", timeZone: "America/Sao_Paulo" }).format(new Date(state.done.accessUntil))
    : "";

  return (
    <main className="max-w-xl mx-auto px-6 py-16 w-full">
      <div className={`rounded-3xl border p-8 space-y-5 ${s.card}`} data-testid="coupon-card">
        <p className="text-xs font-black uppercase tracking-wider text-purple-500">🎟️ {t("coupon_label")} {code}</p>
        {!valid ? (
          <>
            <h1 className="text-2xl font-extrabold">{t("coupon_invalid_title")}</h1>
            <p className={s.muted}>{t("coupon_invalid")}</p>
            <Link href="/planos" className="inline-block rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white">{t("coupon_see_plans")}</Link>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-extrabold">{t("coupon_title", { days })}</h1>
            <p className={s.muted}>{t("coupon_intro", { partner: partnerName, days })}</p>
            {state.done ? (
              <div className={`rounded-2xl border p-4 space-y-3 ${s.sub}`} role="status" data-testid="coupon-success">
                <p className="font-bold">✅ {t("coupon_success", { date: until })}</p>
                <Link href="/dashboard" className="inline-block rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white">{t("coupon_go_dashboard")}</Link>
              </div>
            ) : !isLoaded ? null : isSignedIn ? (
              <button type="button" onClick={redeem} disabled={state.busy} data-testid="coupon-redeem"
                className="rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-60">
                {state.busy ? t("coupon_activating") : t("coupon_activate", { days })}
              </button>
            ) : (
              <div className="flex flex-wrap gap-3">
                <Link href={`/sign-up?redirect_url=${back}`} className="rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white">{t("coupon_sign_up")}</Link>
                <Link href={`/sign-in?redirect_url=${back}`} className={`rounded-xl border px-5 py-3 text-sm font-bold ${s.sub}`}>{t("coupon_sign_in")}</Link>
              </div>
            )}
            {state.error && <p className="text-sm font-semibold text-rose-500" role="alert" data-testid="coupon-error">{state.error}</p>}
            <p className={`text-xs ${s.muted}`}>{t("coupon_terms", { days })}</p>
          </>
        )}
      </div>
    </main>
  );
}
