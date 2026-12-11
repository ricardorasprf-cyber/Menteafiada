"use client";

/**
 * Tela do Painel do Gestor. Recebe dados prontos do servidor e as server actions;
 * aqui ficam só o visual e as traduções (managerCopy, 4 idiomas).
 */
import Link from "next/link";
import { useFormStatus } from "react-dom";
import { useLanguage } from "@/contexts/LanguageContext";

const errorResults = new Set([
  "already_invited", "already_assigned", "inactive", "full", "other_school", "unavailable",
  "invalid_email", "invalid_name", "self_invite", "forbidden", "error",
]);

function SubmitButton({ children, className, ...props }) {
  const { pending } = useFormStatus();
  return (
    <button {...props} disabled={pending} className={`${className} disabled:cursor-wait disabled:opacity-60`}>
      {children}
    </button>
  );
}

function Notice({ message, t, seatLimit = 5 }) {
  if (!message) return null;
  const error = errorResults.has(message);
  return (
    <p role="status" className={`rounded-2xl border px-5 py-3 text-sm font-semibold ${error
      ? "border-rose-300 bg-rose-50 text-rose-900"
      : "border-emerald-300 bg-emerald-50 text-emerald-900"}`}>
      {error ? "⚠️ " : "✅ "}{t("manager_result_" + message, { count: seatLimit })}
    </p>
  );
}

const seatStyles = {
  active: { ring: "border-emerald-300 bg-white", badge: "bg-emerald-100 text-emerald-800", dot: "bg-emerald-500" },
  pending: { ring: "border-amber-300 bg-white", badge: "bg-amber-100 text-amber-900", dot: "bg-amber-500" },
  free: { ring: "border-dashed border-slate-300 bg-white/60", badge: "bg-slate-100 text-slate-600", dot: "bg-slate-300" },
};

export default function ManagerPanel({
  view, actions, message, school, accessUntil, daysLeft, billingCycle, managerName, seats = [],
  invitations = [], hasVerifiedEmail,
}) {
  const { t, locale } = useLanguage();

  if (view === "unavailable") {
    return (
      <main className="mx-auto max-w-3xl px-5 py-16 text-center">
        <p className="text-5xl" aria-hidden="true">🏫</p>
        <h1 className="mt-4 text-3xl font-extrabold">{t("manager_title")}</h1>
        <p className="mt-3 opacity-80">{t("manager_unavailable")}</p>
        <Link href="/planos" className="mt-6 inline-block rounded-xl bg-indigo-700 px-5 py-3 font-bold text-white hover:bg-indigo-800">
          {t("manager_see_plans")}
        </Link>
      </main>
    );
  }

  if (view === "invitations") {
    return (
      <main className="mx-auto max-w-2xl space-y-6 px-5 py-12">
        <header className="rounded-3xl bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-600 p-8 text-white shadow-xl">
          <p className="text-sm font-bold uppercase tracking-widest opacity-80">{t("manager_title")}</p>
          <h1 className="mt-2 text-3xl font-extrabold">{t("manager_invites_title")}</h1>
          <p className="mt-2 text-white/85">{t("manager_invites_intro")}</p>
        </header>
        <Notice message={message} t={t} />
        {invitations.length === 0 && !message && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-700">
            <p>{t(hasVerifiedEmail ? "manager_invites_empty" : "manager_invites_verify")}</p>
            <Link href="/planos" className="mt-4 inline-block font-bold text-indigo-700 underline">
              {t("manager_buy_institutional")}
            </Link>
          </div>
        )}
        {invitations.map((invite) => (
          <form action={actions.acceptSeat} key={invite.organizationId}
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-200 bg-white p-5 text-slate-900 shadow-sm">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-indigo-700">{t("manager_invite_from")}</p>
              <strong className="text-lg">{invite.name}</strong>
            </div>
            <input type="hidden" name="organization" value={invite.organizationId} />
            <SubmitButton className="rounded-xl bg-indigo-700 px-5 py-2.5 font-bold text-white hover:bg-indigo-800">
              {t("manager_accept")}
            </SubmitButton>
          </form>
        ))}
      </main>
    );
  }

  const active = seats.filter((seat) => seat.state === "active").length;
  const pending = seats.filter((seat) => seat.state === "pending").length;
  const free = seats.length - active - pending;
  const expiry = accessUntil && new Intl.DateTimeFormat(locale, {
    dateStyle: "long", timeZone: "America/Sao_Paulo",
  }).format(new Date(accessUntil));


  return (
    <main className="mx-auto max-w-6xl space-y-8 px-5 py-10">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-600 p-8 text-white shadow-2xl sm:p-10">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0">
            <p className="text-sm font-bold uppercase tracking-widest text-white/80">🏫 {t("manager_title")}</p>
            <h1 className="mt-2 break-words text-3xl font-extrabold sm:text-4xl">{school}</h1>
            <p className="mt-2 text-white/85">{t("manager_greeting", { name: managerName })}</p>
          </div>
          <div className={`rounded-2xl px-5 py-4 backdrop-blur ${accessUntil ? "bg-white/15" : "bg-rose-500/80"}`}>
            <p className="text-xs font-bold uppercase tracking-wide text-white/80">
              {t(billingCycle === "granted" ? "manager_plan_granted" : billingCycle === "monthly" ? "manager_plan_monthly" : "manager_plan_annual")}
            </p>
            <p className="mt-1 text-lg font-extrabold">
              {accessUntil ? t("manager_valid_until", { date: expiry }) : t("manager_plan_inactive")}
            </p>
            {accessUntil && <p className="text-sm text-white/80">{t("manager_days_left", { days: daysLeft })}</p>}
            <Link href="/planos" className="mt-3 inline-block rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-indigo-800 hover:bg-indigo-50">
              {t(accessUntil ? "manager_renew" : "manager_activate")}
            </Link>
          </div>
        </div>

        <dl className="relative mt-8 grid grid-cols-3 gap-3 text-center">
          {[["manager_stat_active", active], ["manager_stat_pending", pending], ["manager_stat_free", free]].map(([key, value]) => (
            <div key={key} className="rounded-2xl bg-white/15 px-3 py-4">
              <dt className="text-xs font-semibold uppercase tracking-wide text-white/80">{t(key)}</dt>
              <dd className="mt-1 text-3xl font-extrabold">{value}<span className="text-base font-semibold text-white/70">/{seats.length}</span></dd>
            </div>
          ))}
        </dl>
        <div className="relative mt-4 h-2 overflow-hidden rounded-full bg-white/20" aria-hidden="true">
          <div className="h-full rounded-full bg-emerald-300" style={{ width: `${seats.length ? (active / seats.length) * 100 : 0}%` }} />
        </div>
      </header>

      <Notice message={message} t={t} seatLimit={seats.length} />

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <section aria-labelledby="seats-title" className="space-y-4">
          <div>
            <h2 id="seats-title" className="text-2xl font-extrabold">{t("manager_seats_title")}</h2>
            <p className="text-sm opacity-75">{t("manager_seats_intro", { count: seats.length })}</p>
          </div>

          {accessUntil && free > 0 && (
            <form action={actions.manageSeat}
              className="flex flex-wrap items-end gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-5 text-slate-900">
              <label className="grid min-w-0 flex-1 gap-1.5 text-sm font-bold">
                {t("manager_email_label")}
                <input type="email" name="email" required maxLength={254} placeholder={t("manager_email_placeholder")}
                  className="rounded-xl border border-indigo-200 bg-white px-4 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200" />
              </label>
              <SubmitButton className="rounded-xl bg-indigo-700 px-5 py-2.5 font-bold text-white hover:bg-indigo-800">
                ＋ {t("manager_invite")}
              </SubmitButton>
            </form>
          )}

          <ol className="grid gap-3 sm:grid-cols-2">
            {seats.map((seat) => {
              const style = seatStyles[seat.state];
              return (
                <li key={seat.number} className={`flex flex-col justify-between gap-4 rounded-2xl border-2 p-5 text-slate-900 shadow-sm ${style.ring}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-extrabold text-indigo-800">
                        {seat.number}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold">{seat.name ?? (seat.state === "free" ? t("manager_seat_free_title") : t("manager_seat_educator"))}</p>
                        {seat.email && <p className="break-all text-sm text-slate-600">{seat.email}</p>}
                      </div>
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${style.badge}`}>
                      <span className={`size-2 rounded-full ${style.dot}`} aria-hidden="true" />
                      {t(seat.state === "active" && !accessUntil ? "manager_state_suspended" : "manager_state_" + seat.state)}
                    </span>
                  </div>
                  {seat.state !== "free" && (
                    <form action={actions.manageSeat} className="flex justify-end">
                      <SubmitButton name="revoke" value={seat.number}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800">
                        {t(seat.state === "active" ? "manager_revoke" : "manager_cancel_invite")}
                      </SubmitButton>
                    </form>
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm">
            <h2 className="font-extrabold">🚀 {t("manager_how_title")}</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-700">
              <li>{t("manager_how_1")}</li>
              <li>{t("manager_how_2")}</li>
              <li>{t("manager_how_3")}</li>
            </ol>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
            <h2 className="font-extrabold">🎓 {t("manager_you_title")}</h2>
            <p className="mt-2 text-sm">{t("manager_you_text")}</p>
            <Link href="/dashboard/creator" className="mt-3 inline-block text-sm font-bold underline">{t("manager_open_studio")}</Link>
          </div>
          <form action={actions.renameSchool} className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm">
            <label className="grid gap-1.5 text-sm font-bold">
              {t("manager_school_name")}
              <input name="name" defaultValue={school} required minLength={2} maxLength={120}
                className="rounded-xl border border-slate-300 px-3 py-2 font-normal outline-none focus:border-indigo-500" />
            </label>
            <SubmitButton className="mt-3 w-full rounded-xl border border-indigo-300 px-4 py-2 text-sm font-bold text-indigo-800 hover:bg-indigo-50">
              {t("manager_save_name")}
            </SubmitButton>
          </form>
        </aside>
      </div>
    </main>
  );
}
