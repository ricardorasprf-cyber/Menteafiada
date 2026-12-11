"use client";

import { useId, useRef, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";

const maxLimit = 100;
const messages = {
  invalid: "owner_seat_limit_invalid",
  forbidden: "owner_seat_limit_forbidden",
  not_found: "owner_seat_limit_not_found",
  decrease_not_allowed: "owner_seat_limit_conflict",
  unavailable: "owner_seat_limit_unavailable",
};

export default function SeatLimitForm({ institution, onLimitChange }) {
  const { t } = useLanguage();
  const inputId = useId();
  const requestInProgress = useRef(false);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const current = institution.seatLimit;
  const newLimit = Number(value);
  const valid = /^\d+$/.test(value) && newLimit > current && newLimit <= maxLimit;

  async function submit(event) {
    event.preventDefault();
    if (requestInProgress.current) return;
    if (!valid) {
      setError("invalid");
      return;
    }
    requestInProgress.current = true;
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/admin/institutional/seats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: institution.id, newLimit }),
      });
      const payload = await response.json().catch(() => null);
      const confirmedLimit = payload?.limit;
      const validResponseLimit = Number.isInteger(confirmedLimit) &&
        confirmedLimit >= current && confirmedLimit <= maxLimit;
      if (response.ok && validResponseLimit && confirmedLimit >= newLimit &&
          (payload.status === "updated" || payload.status === "unchanged")) {
        onLimitChange(institution.id, confirmedLimit);
        setOpen(false);
        setNotice(payload.status === "updated" ? "owner_seat_limit_updated" : "owner_seat_limit_unchanged");
      } else if (response.status === 409 && payload?.error === "decrease_not_allowed" && validResponseLimit) {
        onLimitChange(institution.id, confirmedLimit);
        setValue(confirmedLimit < maxLimit ? String(confirmedLimit + 1) : "");
        setError("decrease_not_allowed");
      } else {
        const expectedError = { 400: "invalid", 403: "forbidden", 404: "not_found" }[response.status];
        setError(expectedError && payload?.error === expectedError ? expectedError : "unavailable");
      }
    } catch {
      setError("unavailable");
    } finally {
      requestInProgress.current = false;
      setSaving(false);
    }
  }

  if (!institution.canExpand) {
    return <p className="my-4 text-sm opacity-75">{t("owner_seat_limit_not_configured")}</p>;
  }

  return (
    <div className="my-4">
      {current >= maxLimit ? (
        <p className="text-sm">{t("owner_seat_limit_ceiling", { limit: maxLimit })}</p>
      ) : !open ? (
        <button
          type="button"
          onClick={() => {
            setValue(String(current + 1));
            setError(null);
            setNotice(null);
            setOpen(true);
          }}
          className="rounded-xl bg-orange-700 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-800"
        >
          {t("owner_seat_limit_expand")}
        </button>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-3 rounded-xl border border-current/20 p-3">
          <label htmlFor={inputId} className="block text-sm font-semibold">{t("owner_seat_limit_new")}</label>
          <input
            id={inputId}
            type="number"
            inputMode="numeric"
            min={current + 1}
            max={maxLimit}
            step={1}
            required
            disabled={saving}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setError(null);
            }}
            className="w-full rounded-lg border border-current/25 bg-transparent px-3 py-2 sm:max-w-36"
          />
          <p className="text-sm">
            {valid
              ? t("owner_seat_limit_confirmation", { current, next: newLimit })
              : t("owner_seat_limit_range", { min: current + 1, max: maxLimit })}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={saving} className="rounded-xl bg-orange-700 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-800 disabled:opacity-60">
              {t(saving ? "owner_seat_limit_saving" : "owner_seat_limit_confirm")}
            </button>
            <button type="button" disabled={saving} onClick={() => { setOpen(false); setError(null); }} className="rounded-xl border border-current/25 px-4 py-2 text-sm font-semibold disabled:opacity-60">
              {t("owner_seat_limit_cancel")}
            </button>
          </div>
        </form>
      )}
      {error && <p role="alert" className="mt-2 text-sm font-semibold">{t(messages[error], { limit: current })}</p>}
      {notice && <p role="status" className="mt-2 text-sm font-semibold">{t(notice, { limit: current })}</p>}
    </div>
  );
}
