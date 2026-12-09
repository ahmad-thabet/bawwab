"use client";

import { useState } from "react";

import { buttonSecondary, buttonSmall } from "@/components/ui";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";

import { setSentAction } from "./actions";

const btn = `${buttonSecondary} ${buttonSmall}`;

/** Copies one ready message per shown guest and can mark them as sent. */
export function BulkBar({
  eventId,
  items,
}: {
  eventId: string;
  items: { id: string; text: string }[];
}) {
  const { t } = useI18n();
  const s = t.app.sent;
  const [note, setNote] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        className={btn}
        onClick={async () => {
          if (items.length === 0) {
            setNote(s.bulkNone);
            return;
          }
          // One message per guest, separated by a divider so they can be pasted one by one.
          await navigator.clipboard.writeText(items.map((i) => i.text).join("\n\n----\n\n"));
          setNote(fmt(s.bulkCopied, { n: items.length }));
        }}
      >
        {s.bulkCopy}
      </button>
      <button
        type="button"
        className={btn}
        disabled={items.length === 0}
        onClick={() =>
          setSentAction(
            eventId,
            items.map((i) => i.id),
            true,
          )
        }
      >
        {s.markAllSent}
      </button>
      {note && <span className="text-xs text-stone-500">{note}</span>}
    </div>
  );
}
