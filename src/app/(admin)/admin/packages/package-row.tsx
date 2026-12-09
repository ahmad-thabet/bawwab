"use client";

import { useState } from "react";

import { useI18n } from "@/i18n/provider";
import { fmt } from "@/i18n/format";
import type { Package } from "@/server/services/packages";

import { deletePackageAction } from "./actions";

const btn = "rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-semibold text-stone-700 transition hover:border-brand-400 hover:text-brand-800";

export function PackageRow({ pkg }: { pkg: Package }) {
  const { t } = useI18n();
  const a = t.app.admin;
  const [message, setMessage] = useState<string | null>(null);
  let templates: string[] = [];
  try {
    templates = JSON.parse(pkg.allowedTemplates) as string[];
  } catch {
    templates = [];
  }
  return (
    <li className="rounded-lg border border-stone-200 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-medium">{pkg.name}</span>
          {pkg.priceNote && (
            <span className="ms-2 text-sm text-stone-500">{pkg.priceNote}</span>
          )}
          {pkg.description && (
            <p className="mt-0.5 text-sm text-stone-600">{pkg.description}</p>
          )}
          <p className="mt-1 text-xs text-stone-500">
            {fmt(a.pkgLimits, { events: pkg.maxEvents, perEvent: pkg.maxGuestsPerEvent })}
            {pkg.maxTotalGuests != null && ` - ${fmt(a.pkgTotal, { n: pkg.maxTotalGuests })}`}
            {pkg.durationDays != null && ` - ${fmt(a.pkgDays, { n: pkg.durationDays })}`} -{" "}
            {a.pkgTemplates}: {templates.join(", ")}
            {!pkg.personalLinks && ` - ${a.pkgNoLinks}`}
            {!pkg.csvImport && ` - ${a.pkgNoCsv}`}
            {!pkg.rsvp && ` - ${a.pkgNoRsvp}`}
            {pkg.uploads &&
              ` - ${a.pkgUploads}${
                pkg.maxUploadBytes != null
                  ? ` (${Math.floor(pkg.maxUploadBytes / 1024 / 1024)} MB)`
                  : ""
              }`}
          </p>
        </div>
        <button
          type="button"
          className={`${btn} text-red-600`}
          onClick={async () => {
            await deletePackageAction(pkg.id);
            setMessage(a.deleteRequested);
          }}
        >
          {a.delete}
        </button>
      </div>
      {message && <p className="mt-1 text-xs text-stone-500">{message}</p>}
    </li>
  );
}
