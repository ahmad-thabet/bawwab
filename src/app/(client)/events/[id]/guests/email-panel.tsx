"use client";

import { useState } from "react";

import { buttonSecondary, buttonSmall } from "@/components/ui";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";

import { sendEmailInvitesAction } from "./actions";

/** Emails invitations to unsent guests with an address. Explains when email is off. */
export function EmailPanel({ eventId, enabled, guestIds }: { eventId: string; enabled: boolean; guestIds: string[] }) {
  const { t } = useI18n();
  const m = t.app.email;
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!enabled) return <p className="text-xs text-stone-500">{m.off}</p>;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={busy || guestIds.length === 0}
        className={`${buttonSecondary} ${buttonSmall}`}
        onClick={async () => {
          setBusy(true);
          const r = await sendEmailInvitesAction(eventId, guestIds);
          setBusy(false);
          if (r.error) setNote(r.error === "rate_limited" ? m.rateLimited : m.errorGeneric);
          else
            setNote(
              fmt(m.result, { sent: r.sent ?? 0, failed: r.failed ?? 0 }) + (r.limitReached ? ` ${m.dailyLimit}` : ""),
            );
        }}
      >
        {fmt(m.send, { n: guestIds.length })}
      </button>
      {note && <span className="text-xs text-stone-500">{note}</span>}
    </div>
  );
}
