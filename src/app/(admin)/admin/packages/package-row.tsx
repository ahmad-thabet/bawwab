"use client";

import { useState } from "react";

import type { Package } from "@/server/services/packages";

import { deletePackageAction } from "./actions";

const btn = "rounded-md border border-neutral-300 px-2 py-1 text-xs";

export function PackageRow({ pkg }: { pkg: Package }) {
  const [message, setMessage] = useState<string | null>(null);
  let templates: string[] = [];
  try {
    templates = JSON.parse(pkg.allowedTemplates) as string[];
  } catch {
    templates = [];
  }
  return (
    <li className="rounded-lg border border-neutral-200 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-medium">{pkg.name}</span>
          {pkg.priceNote && (
            <span className="ms-2 text-sm text-neutral-500">{pkg.priceNote}</span>
          )}
          {pkg.description && (
            <p className="mt-0.5 text-sm text-neutral-600">{pkg.description}</p>
          )}
          <p className="mt-1 text-xs text-neutral-500">
            {pkg.maxEvents} events - {pkg.maxGuestsPerEvent} guests/event
            {pkg.maxTotalGuests != null && ` - ${pkg.maxTotalGuests} total guests`}
            {pkg.durationDays != null && ` - ${pkg.durationDays} days`} - templates:{" "}
            {templates.join(", ")}
            {!pkg.personalLinks && " - no personal links"}
            {!pkg.csvImport && " - no CSV import"}
            {!pkg.rsvp && " - no RSVP"}
            {pkg.uploads &&
              ` - uploads${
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
            setMessage(
              "Delete requested. Packages with subscriptions cannot be deleted.",
            );
          }}
        >
          Delete
        </button>
      </div>
      {message && <p className="mt-1 text-xs text-neutral-500">{message}</p>}
    </li>
  );
}
