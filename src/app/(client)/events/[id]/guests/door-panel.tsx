"use client";

import { useState } from "react";

import { buttonSecondary, buttonSmall } from "@/components/ui";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";

import { createDoorLinkAction, revokeDoorLinkAction } from "./actions";

const btn = `${buttonSecondary} ${buttonSmall}`;

/** Create or revoke the door staff link. The URL is shown once, right after creating. */
export function DoorPanel({ eventId, active }: { eventId: string; active: boolean }) {
  const { t } = useI18n();
  const d = t.app.doorAdmin;
  const [isActive, setActive] = useState(active);
  const [url, setUrl] = useState<string | null>(null);
  return (
    <div className="space-y-2 text-sm">
      <p className="text-stone-600">{isActive ? d.active : d.none}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={btn}
          onClick={async () => {
            const r = await createDoorLinkAction(eventId);
            if (r.url) {
              setUrl(r.url);
              setActive(true);
            }
          }}
        >
          {isActive ? d.replace : d.create}
        </button>
        {isActive && (
          <button
            type="button"
            className={btn}
            onClick={async () => {
              await revokeDoorLinkAction(eventId);
              setActive(false);
              setUrl(null);
            }}
          >
            {d.revoke}
          </button>
        )}
      </div>
      {url && (
        <div className="rounded-lg border border-stone-200 bg-stone-50 p-2">
          <p className="text-xs text-stone-500">{fmt(d.shownOnce, {})}</p>
          <code dir="ltr" className="block break-all text-xs">{url}</code>
          <button type="button" className={`${btn} mt-2`} onClick={() => navigator.clipboard.writeText(url)}>
            {d.copy}
          </button>
        </div>
      )}
    </div>
  );
}
