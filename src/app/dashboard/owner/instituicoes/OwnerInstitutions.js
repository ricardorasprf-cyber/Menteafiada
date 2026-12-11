"use client";

import Link from "next/link";
import { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/app/components/ThemeProvider";
import SeatLimitForm from "./SeatLimitForm";

const badgeStyles = {
  active: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  pending: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
};

function StatusBadge({ status, t }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${badgeStyles[status] ?? "bg-slate-500/15"}`}>
      {t(`owner_institution_status_${status}`)}
    </span>
  );
}

function normalize(value) {
  return (value ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export default function OwnerInstitutions({ institutions = [], unavailable }) {
  const { t, locale } = useLanguage();
  const { theme } = useTheme();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [confirmedLimits, setConfirmedLimits] = useState({});
  const dark = theme === "theme-dark" || theme === "theme-synthwave";
  const surface = dark ? "border-slate-700 bg-slate-900 text-slate-100" : "border-stone-200 bg-[#fffaf3] text-stone-900";
  const pane = `min-w-0 rounded-2xl border p-4 sm:p-6 ${surface}`;
  const term = normalize(query.trim());
  const visible = institutions
    .filter(({ name, manager }) => [name, manager?.email].some((value) => normalize(value).includes(term)))
    .map((institution) => {
      const seatLimit = confirmedLimits[institution.id];
      if (!institution.canExpand || !seatLimit || seatLimit <= institution.seatLimit) return institution;
      return {
        ...institution,
        seatLimit,
        available: Math.max(0, seatLimit - institution.occupied - institution.pending),
      };
    });
  const selected = visible.find(({ id }) => id === selectedId) ?? visible[0];
  const updateSeatLimit = (id, limit) => setConfirmedLimits((previous) => ({
    ...previous,
    [id]: Math.max(limit, previous[id] ?? 0),
  }));
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "America/Sao_Paulo" });
  const formatDate = (value) => value ? dates.format(new Date(value)) : "—";
  const summary = (institution) => t("owner_institutions_seat_summary", institution);

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <Link href="/dashboard/owner" prefetch={false} className="mb-4 inline-block text-sm font-semibold underline underline-offset-4">
        ← {t("owner_panel")}
      </Link>
      <h1 className="mb-5 text-3xl font-bold">{t("owner_institutions_title")}</h1>
      {unavailable ? (
        <p role="alert" className={pane}>{t("owner_institutions_unavailable")}</p>
      ) : !institutions.length ? (
        <p className={pane}>{t("owner_institutions_empty")}</p>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <section className={pane} aria-label={t("owner_institutions_title")}>
            <label htmlFor="institution-search" className="mb-2 block text-sm font-semibold">{t("owner_institutions_search")}</label>
            <input
              id="institution-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="mb-4 w-full rounded-xl border border-current/25 bg-transparent px-3 py-2"
            />
            {visible.length ? (
              <ul className="space-y-2">
                {visible.map((institution) => {
                  const active = selected?.id === institution.id;
                  return (
                    <li key={institution.id}>
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedId(institution.id)}
                        className={`w-full rounded-xl border px-3 py-3 text-start transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${active ? "border-orange-600/60 bg-orange-500/10" : "border-current/15 hover:bg-orange-500/10"}`}
                      >
                        <span className="flex flex-wrap items-start justify-between gap-2">
                          <span className="min-w-0 break-words font-semibold">{institution.name}</span>
                          <StatusBadge status={institution.status} t={t} />
                        </span>
                        <span className="mt-1 block break-all text-sm opacity-75">{institution.manager?.email ?? "—"}</span>
                        <span className="mt-2 block text-xs opacity-80">
                          {t("owner_institutions_access_until")} {formatDate(institution.accessUntil)} · {summary(institution)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : <p role="status">{t("owner_institutions_no_matches")}</p>}
          </section>

          {selected && (
            <section className={pane} aria-labelledby="institution-detail">
              <h2 id="institution-detail" className="break-words text-xl font-bold">{selected.name}</h2>
              <dl className="my-4 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="font-semibold">{t("owner_institutions_manager")}</dt>
                  <dd className="break-words">{selected.manager?.name}</dd>
                  <dd className="break-all">{selected.manager?.email ?? t(selected.hasManager ? "owner_institutions_email_missing" : "owner_institutions_no_manager")}</dd>
                </div>
                <div>
                  <dt className="font-semibold">{t("owner_institutions_access_until")}</dt>
                  <dd>{formatDate(selected.accessUntil)}</dd>
                </div>
                <div>
                  <dt className="font-semibold">{t("owner_institutions_source")}</dt>
                  <dd>{selected.source === "owner_grant" ? t("owner_institutions_source_grant") : selected.source === "pix" ? "Pix" : "—"}</dd>
                </div>
                <div>
                  <dt className="font-semibold">{t("owner_institutions_licenses")}</dt>
                  <dd>{t("owner_seat_limit_total", { limit: selected.seatLimit })}</dd>
                  <dd>{summary(selected)}</dd>
                </div>
              </dl>
              <SeatLimitForm key={selected.id} institution={selected} onLimitChange={updateSeatLimit} />
              <h3 className="border-t border-current/15 pt-4 font-bold">{t("owner_institutions_members")}</h3>
              {selected.members.length ? (
                <ul className="mt-2 divide-y divide-current/15">
                  {selected.members.map((member) => (
                    <li key={member.number} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
                      <div className="min-w-0">
                        {member.name && <p className="break-words font-medium">{member.name}</p>}
                        <p className="break-all">{member.email ?? t("owner_institutions_email_missing")}</p>
                        {member.invitedEmail && member.invitedEmail.toLowerCase() !== member.email?.toLowerCase() && (
                          <p className="break-all text-xs opacity-75">
                            {t("owner_institutions_invited_email", { email: member.invitedEmail })}
                          </p>
                        )}
                      </div>
                      <StatusBadge status={member.status} t={t} />
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-sm">{t("owner_institutions_no_members")}</p>}
            </section>
          )}
        </div>
      )}
    </main>
  );
}
