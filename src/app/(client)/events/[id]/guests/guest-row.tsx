"use client";

import { useState } from "react";

import type { Guest } from "@/server/services/guests";

import {
  deleteGuestAction,
  regenerateGuestAction,
  revokeGuestAction,
  unrevokeGuestAction,
} from "./actions";

const btn = "rounded-md border border-neutral-300 px-2 py-1 text-xs";

export function GuestRow({
  guest,
  eventId,
  appUrl,
}: {
  guest: Guest;
  eventId: string;
  appUrl: string;
}) {
  const [copied, setCopied] = useState(false);
  const link = `${appUrl}/g/${guest.code}`;
  const revoked = Boolean(guest.revokedAt);
  return (
    <li className="rounded-lg border border-neutral-200 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className={`font-medium ${revoked ? "line-through opacity-60" : ""}`}>
            {guest.name}
          </span>
          {guest.group && (
            <span className="ms-2 rounded-full bg-neutral-100 px-2 py-0.5 text-xs">
              {guest.group}
            </span>
          )}
          {revoked && (
            <span className="ms-2 rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-800">
              revoked
            </span>
          )}
          {guest.openCount > 0 ? (
            <span
              className="ms-2 rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800"
              title={
                guest.lastOpenedAt
                  ? `Last opened ${new Date(guest.lastOpenedAt).toLocaleString()}`
                  : undefined
              }
            >
              opened {guest.openCount}x
            </span>
          ) : (
            !revoked && (
              <span className="ms-2 rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600">
                not opened
              </span>
            )
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            className={btn}
            onClick={async () => {
              await navigator.clipboard.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? "Copied" : "Copy link"}
          </button>
          <button
            type="button"
            className={btn}
            onClick={() => regenerateGuestAction(eventId, guest.id)}
          >
            Regenerate
          </button>
          {revoked ? (
            <button
              type="button"
              className={btn}
              onClick={() => unrevokeGuestAction(eventId, guest.id)}
            >
              Restore
            </button>
          ) : (
            <button
              type="button"
              className={btn}
              onClick={() => revokeGuestAction(eventId, guest.id)}
            >
              Revoke
            </button>
          )}
          <button
            type="button"
            className={`${btn} text-red-600`}
            onClick={() => deleteGuestAction(eventId, guest.id)}
          >
            Delete
          </button>
        </div>
      </div>
      <p className="mt-1 truncate text-xs text-neutral-400">{link}</p>
    </li>
  );
}
