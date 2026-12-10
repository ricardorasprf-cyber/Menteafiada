"use client";

import { useEffect } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/app/components/ThemeProvider";
import { pixAccessChangedEvent } from "@/lib/usePixPlan";
import { WELCOME_PLANS } from "@/lib/planWelcome";

const STYLES = {
  "theme-classic": {
    card: "bg-white border-slate-200 shadow-lg",
    muted: "text-slate-500",
    primary: "bg-indigo-600 hover:bg-indigo-500 text-white",
    secondary: "bg-white border-slate-300 hover:border-indigo-400 text-slate-800",
  },
  "theme-dark": {
    card: "bg-slate-900/80 border-slate-800",
    muted: "text-slate-400",
    primary: "bg-purple-600 hover:bg-purple-500 text-white",
    secondary: "bg-slate-900 border-slate-700 hover:border-purple-500 text-slate-100",
  },
  "theme-synthwave": {
    card: "bg-[#090d22]/90 border-fuchsia-500/30",
    muted: "text-cyan-100/70",
    primary: "bg-gradient-to-r from-fuchsia-600 to-cyan-500 hover:from-fuchsia-500 hover:to-cyan-400 text-white",
    secondary: "bg-[#090d22] border-cyan-500/40 hover:border-fuchsia-400 text-cyan-100",
  },
  "theme-sepia": {
    card: "bg-[#fffdf8] border-[#e6dec8]",
    muted: "text-[#78716c]",
    primary: "bg-amber-700 hover:bg-amber-600 text-white",
    secondary: "bg-[#f3ece0] border-[#d6cbb2] hover:border-amber-600 text-[#292524]",
  },
};

export default function WelcomePlan({ planKey, accessUntil, name }) {
  const { t, locale } = useLanguage();
  const { theme } = useTheme();
  const styles = STYLES[theme] || STYLES["theme-classic"];
  const plan = WELCOME_PLANS[planKey];

  useEffect(() => {
    // Menus e limites da conta passam a usar o plano novo.
    window.dispatchEvent(new Event(pixAccessChangedEvent));
    confetti({ particleCount: 120, spread: 80, origin: { y: 0.4 } });
  }, []);

  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "America/Sao_Paulo" }).format(new Date(accessUntil));

  return (
    <main className="flex-1 bg-[var(--background)] text-[var(--foreground)] px-4 py-10 sm:py-14">
      <section className={`max-w-2xl mx-auto rounded-3xl border p-6 sm:p-10 space-y-6 ${styles.card}`} aria-labelledby="welcome-title">
        <div className="text-center space-y-3">
          <span className="text-5xl block" aria-hidden="true">{plan.icon}</span>
          <h1 id="welcome-title" className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t("plans_welcome_title", { name: name || t("user_name_fallback") })}
          </h1>
          <p data-testid="welcome-active" className={styles.muted}>
            {t("plans_welcome_active", { plan: t(plan.name), date })}
          </p>
        </div>

        <div>
          <h2 className="text-lg font-extrabold mb-3">{t("plans_welcome_benefits")}</h2>
          <ul data-testid="welcome-benefits" className="space-y-2">
            {plan.features.map((feature) => (
              <li key={feature} className="flex items-start gap-3 text-sm">
                <span className="text-emerald-500 font-black" aria-hidden="true">✓</span>
                <span>{t(feature)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap gap-3">
          {plan.actions.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className={`rounded-xl px-5 py-3 text-center text-sm font-bold transition ${action.primary ? styles.primary : `border ${styles.secondary}`}`}
            >
              {t(action.label)}
            </Link>
          ))}
          <Link href="/planos" className={`rounded-xl px-5 py-3 text-center text-sm font-semibold underline ${styles.muted}`}>
            {t("plans_welcome_see_plans")}
          </Link>
        </div>
      </section>
    </main>
  );
}
