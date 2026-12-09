"use client";

import { useState } from "react";

import { buttonSecondary, buttonSmall } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import type { UsageLevel } from "@/lib/usage";

import { requestUpgradeAction } from "./actions";

/** Banner at 80% (warn) and 100% (full) of a package limit. */
export function UpgradeBanner({ level, alreadyRequested }: { level: UsageLevel; alreadyRequested: boolean }) {
  const { t } = useI18n();
  const u = t.app.upgrade;
  const [requested, setRequested] = useState(alreadyRequested);
  if (level === "ok") return null;
  const tone = level === "full" ? "border-red-200 bg-red-50 text-red-900" : "border-amber-200 bg-amber-50 text-amber-900";
  return (
    <div role="status" className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm ${tone}`}>
      <p>{level === "full" ? u.full : u.warn}</p>
      {requested ? (
        <span className="font-medium">{u.requested}</span>
      ) : (
        <button
          type="button"
          className={`${buttonSecondary} ${buttonSmall}`}
          onClick={async () => {
            await requestUpgradeAction();
            setRequested(true);
          }}
        >
          {u.request}
        </button>
      )}
    </div>
  );
}
