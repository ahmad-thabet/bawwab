"use client";

import { useEffect, useRef, useState } from "react";

import { buttonPrimary, buttonSecondary } from "@/components/ui";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";
import { whatsappShareUrl } from "@/lib/share";

import { setSentAction } from "../actions";

type Item = { id: string; name: string; phone: string; text: string };

/**
 * One guest at a time. Opening WhatsApp starts a wait; when the tab becomes
 * visible again the guest is marked as sent and the next one is shown. The
 * last mark can be undone. Phone numbers stay in the page and the wa.me link.
 */
export function QueueClient({
  eventId,
  items,
  skipped,
}: {
  eventId: string;
  items: Item[];
  skipped: number;
}) {
  const { t } = useI18n();
  const q = t.app.queue;
  const [index, setIndex] = useState(0);
  const [lastDone, setLastDone] = useState<Item | null>(null);
  const waiting = useRef(false);

  useEffect(() => {
    async function onReturn() {
      if (document.visibilityState !== "visible" || !waiting.current) return;
      waiting.current = false;
      const item = items[index];
      if (!item) return;
      await setSentAction(eventId, [item.id], true);
      setLastDone(item);
      setIndex((i) => i + 1);
    }
    document.addEventListener("visibilitychange", onReturn);
    return () => document.removeEventListener("visibilitychange", onReturn);
  }, [eventId, index, items]);

  const current = items[index];
  return (
    <div className="mt-4 space-y-4">
      {skipped > 0 && <p className="text-sm text-stone-500">{fmt(q.skipped, { n: skipped })}</p>}
      {current ? (
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-stone-500">{fmt(q.progress, { i: index + 1, n: items.length })}</p>
          <p className="mt-1 text-lg font-medium">{current.name}</p>
          <p className="mt-2 whitespace-pre-wrap text-sm text-stone-600">{current.text}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={whatsappShareUrl(current.text, current.phone)}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonPrimary}
              onClick={() => {
                waiting.current = true;
              }}
            >
              {q.openWhatsapp}
            </a>
            <button type="button" className={buttonSecondary} onClick={() => setIndex((i) => i + 1)}>
              {q.skip}
            </button>
          </div>
        </div>
      ) : (
        <p className="rounded-xl bg-brand-50 p-4 text-sm text-brand-900">
          {items.length === 0 ? q.empty : q.done}
        </p>
      )}
      {lastDone && (
        <p className="text-sm text-stone-600">
          {fmt(q.marked, { name: lastDone.name })}{" "}
          <button
            type="button"
            className="underline"
            onClick={async () => {
              await setSentAction(eventId, [lastDone.id], false);
              setIndex((i) => Math.max(0, i - 1));
              setLastDone(null);
            }}
          >
            {q.undo}
          </button>
        </p>
      )}
    </div>
  );
}
