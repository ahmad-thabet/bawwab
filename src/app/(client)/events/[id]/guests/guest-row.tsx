"use client";

import { useState } from "react";

import type { Locale } from "@/i18n";
import { shareMessage, whatsappShareUrl } from "@/lib/share";
import type { Guest } from "@/server/services/guests";
import type { Rsvp } from "@/server/services/rsvp";

import {
  deleteGuestAction,
  regenerateGuestAction,
  revokeGuestAction,
  unrevokeGuestAction,
} from "./actions";

import { buttonSecondary, buttonSmall } from "@/components/ui";

const btn = `${buttonSecondary} ${buttonSmall}`;

export function GuestRow({
  guest,
  eventId,
  appUrl,
  eventTitle,
  eventLocale,
  rsvp,
}: {
  guest: Guest;
  eventId: string;
  appUrl: string;
  eventTitle: string;
  eventLocale: Locale;
  rsvp?: Rsvp | null;
}) {
  const [copied, setCopied] = useState(false);
  const [msgCopied, setMsgCopied] = useState(false);
  const [shareLang, setShareLang] = useState<Locale>(eventLocale);
  const link = `${appUrl}/g/${guest.code}`;
  const message = shareMessage(shareLang, {
    guestName: guest.name,
    eventTitle,
    link,
  });
  const revoked = Boolean(guest.revokedAt);
  return (
    <li className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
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
          {rsvp && (
            <span
              className={`ms-2 rounded-full px-2 py-0.5 text-xs ${
                rsvp.status === "yes"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-neutral-200 text-neutral-700"
              }`}
              title={rsvp.note ?? undefined}
            >
              {rsvp.status === "yes" ? `RSVP yes (${rsvp.partySize})` : "RSVP no"}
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
            onClick={async () => {
              await navigator.clipboard.writeText(message);
              setMsgCopied(true);
              setTimeout(() => setMsgCopied(false), 1500);
            }}
          >
            {msgCopied ? "Copied" : "Copy message"}
          </button>
          <a
            className={btn}
            href={whatsappShareUrl(message)}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp
          </a>
          <span className="inline-flex overflow-hidden rounded-md border border-neutral-300">
            {(["en", "ar"] as const).map((l) => (
              <button
                key={l}
                type="button"
                className={`px-2 py-1 text-xs ${
                  shareLang === l ? "bg-neutral-900 text-white" : "bg-white"
                }`}
                onClick={() => setShareLang(l)}
              >
                {l === "en" ? "EN" : "ع"}
              </button>
            ))}
          </span>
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
