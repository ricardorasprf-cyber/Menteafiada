"use client";

import { useEffect, useState } from "react";
import { resolveUserPlan } from "@/lib/planLimits";

export const pixAccessChangedEvent = "menteafiada:pix-access-changed";

export function usePixPlan(userId, role, tier) {
  const plan = resolveUserPlan(role, tier);
  const [access, setAccess] = useState(null);
  const [revision, setRevision] = useState(0);
  const eligible = plan.key === "free" || plan.key === "student_pro";

  useEffect(() => {
    if (!userId || !eligible) return;
    const refresh = () => setRevision((value) => value + 1);
    window.addEventListener(pixAccessChangedEvent, refresh);
    return () => window.removeEventListener(pixAccessChangedEvent, refresh);
  }, [eligible, userId]);

  useEffect(() => {
    if (!userId || !eligible) return;
    const controller = new AbortController();
    fetch("/api/payments/pix", { cache: "no-store", signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (!controller.signal.aborted) setAccess({ userId, until: data?.accessUntil, planId: data?.planId });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [eligible, userId, revision]);

  return eligible && access?.userId === userId && access?.until
    ? resolveUserPlan(role, access.planId ?? "creator_pro") : plan;
}
