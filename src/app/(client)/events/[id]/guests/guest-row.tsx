"use client";

import { useState } from "react";

import type { Locale } from "@/i18n";
import { fmt, formatDateTime } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";
import { shareMessage, whatsappShareUrl } from "@/lib/share";
import type { Guest } from "@/server/services/guests";
import type { Rsvp } from "@/server/services/rsvp";

import {
  deleteGuestAction,
  regenerateGuestAction,
  revokeGuestAction,
  setGuestGroupAction,
  setMaxPartyAction,
  setSentAction,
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
  templates,
  emailStatus,
  rsvp,
  groups,
}: {
  guest: Guest;
  eventId: string;
  appUrl: string;
  eventTitle: string;
  eventLocale: Locale;
  templates: { en: string | null; ar: string | null };
  emailStatus?: "sent" | "failed" | null;
  rsvp?: Rsvp | null;
  groups: string[];
}) {
  const { t, locale } = useI18n();
  const g = t.app.guests;
  const [copied, setCopied] = useState(false);
  const [msgCopied, setMsgCopied] = useState(false);
  const [shareLang, setShareLang] = useState<Locale>(eventLocale);
  const link = `${appUrl}/g/${guest.code}`;
  const message = shareMessage(shareLang, {
    template: templates[shareLang],
    guestName: guest.name,
    eventTitle,
    link,
  });
  const revoked = Boolean(guest.revokedAt);
  const chip = "ms-2 rounded-full px-2 py-0.5 text-xs";
  return (
    <li className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <span className={`break-words font-medium ${revoked ? "line-through opacity-60" : ""}`}>
            {guest.name}
          </span>
          {guest.group && (
            <span className={`${chip} bg-stone-100`}>{guest.group}</span>
          )}
          {guest.sentAt && (
            <span className={`${chip} bg-sky-100 text-sky-800`}>{t.app.sent.badge}</span>
          )}
          {emailStatus && (
            <span className={`${chip} ${emailStatus === "sent" ? "bg-sky-100 text-sky-800" : "bg-red-100 text-red-800"}`}>
              {emailStatus === "sent" ? t.app.email.statusSent : t.app.email.statusFailed}
            </span>
          )}
          {revoked && <span className={`${chip} bg-red-100 text-red-800`}>{g.revoked}</span>}
          {rsvp && (
            <span
              className={`${chip} ${
                rsvp.status === "yes"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-stone-200 text-stone-700"
              }`}
              title={rsvp.note ?? undefined}
            >
              {rsvp.status === "yes" ? fmt(g.rsvpYes, { n: rsvp.partySize }) : g.rsvpNo}
            </span>
          )}
          {guest.openCount > 0 ? (
            <span
              className={`${chip} bg-green-100 text-green-800`}
              title={
                guest.lastOpenedAt
                  ? fmt(g.lastOpened, { when: formatDateTime(guest.lastOpenedAt, locale) })
                  : undefined
              }
            >
              {fmt(g.opened, { n: guest.openCount })}
            </span>
          ) : (
            !revoked && (
              <span className={`${chip} bg-stone-100 text-stone-600`}>{g.notOpened}</span>
            )
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={btn}
            onClick={async () => {
              await navigator.clipboard.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? g.copied : g.copyLink}
          </button>
          <a
            className={btn}
            href={whatsappShareUrl(message, guest.phone)}
            target="_blank"
            rel="noopener noreferrer"
          >
            {g.whatsapp}
          </a>
          <details className="relative">
            <summary className={`${btn} cursor-pointer list-none`}>{g.more}</summary>
            <div className="absolute end-0 z-10 mt-1 flex w-56 flex-col gap-2 rounded-xl border border-stone-200 bg-white p-3 shadow-lg">
              <button
                type="button"
                className={btn}
                onClick={async () => {
                  await navigator.clipboard.writeText(message);
                  setMsgCopied(true);
                  setTimeout(() => setMsgCopied(false), 1500);
                }}
              >
                {msgCopied ? g.copied : g.copyMessage}
              </button>
              <div className="flex items-center justify-between gap-2 text-xs text-stone-600">
                <span>{g.messageLanguage}</span>
                <span className="inline-flex overflow-hidden rounded-full border border-stone-300">
                  {(["en", "ar"] as const).map((l) => (
                    <button
                      key={l}
                      type="button"
                      aria-pressed={shareLang === l}
                      className={`min-h-8 px-3 py-1 text-xs ${
                        shareLang === l ? "bg-brand-700 text-white" : "bg-white"
                      }`}
                      onClick={() => setShareLang(l)}
                    >
                      {l === "en" ? "EN" : "ع"}
                    </button>
                  ))}
                </span>
              </div>
              <button
                type="button"
                className={btn}
                onClick={() => setSentAction(eventId, [guest.id], !guest.sentAt)}
              >
                {guest.sentAt ? t.app.sent.markNotSent : t.app.sent.markSent}
              </button>
              <label className="text-xs text-stone-600">
                {g.group}
                <select
                  className="mt-1 block w-full rounded-lg border border-stone-300 bg-white px-2 py-1 text-sm"
                  value={guest.group ?? ""}
                  onChange={(ev) =>
                    setGuestGroupAction(eventId, guest.id, guest.name, ev.target.value)
                  }
                >
                  <option value="">-</option>
                  {groups.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-stone-600">
                {t.app.party.label}
                <input
                  type="number"
                  min={1}
                  max={100}
                  defaultValue={guest.maxParty ?? ""}
                  placeholder={t.app.party.hint}
                  className="mt-1 block w-full rounded-lg border border-stone-300 bg-white px-2 py-1 text-sm"
                  onBlur={(ev) => {
                    if (ev.target.value !== String(guest.maxParty ?? "")) {
                      setMaxPartyAction(eventId, guest.id, ev.target.value);
                    }
                  }}
                />
              </label>
              <button
                type="button"
                className={btn}
                onClick={() => regenerateGuestAction(eventId, guest.id)}
              >
                {g.regenerate}
              </button>
              {revoked ? (
                <button
                  type="button"
                  className={btn}
                  onClick={() => unrevokeGuestAction(eventId, guest.id)}
                >
                  {g.restore}
                </button>
              ) : (
                <button
                  type="button"
                  className={btn}
                  onClick={() => revokeGuestAction(eventId, guest.id)}
                >
                  {g.revoke}
                </button>
              )}
              <button
                type="button"
                className={`${btn} text-red-600`}
                onClick={() => deleteGuestAction(eventId, guest.id)}
              >
                {g.delete}
              </button>
            </div>
          </details>
        </div>
      </div>
      <p className="mt-2 break-all text-xs text-stone-400" dir="ltr">{link}</p>
    </li>
  );
}
