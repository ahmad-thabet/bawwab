"use client";

import Link from "next/link";
import { useState } from "react";

import { buttonPrimary, buttonSecondary, buttonSmall, inputClass } from "@/components/ui";
import { fmt, plural } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";

import { createGroupAction, deleteGroupAction, renameGroupAction } from "./actions";
import { guestErrorText } from "./guest-errors";

const btn = `${buttonSecondary} ${buttonSmall}`;

export function GroupsPanel({
  eventId,
  groups,
  active,
}: {
  eventId: string;
  groups: { id: string; name: string; guests: number }[];
  active?: string;
}) {
  const { t, locale } = useI18n();
  const gr = t.app.groups;
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const base = `/events/${eventId}/guests`;

  async function create() {
    const r = await createGroupAction(eventId, name);
    setError(r.error ? guestErrorText(t, r.error) : null);
    if (!r.error) setName("");
  }

  return (
    <div className="mt-3 space-y-3">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <input
          aria-label={gr.newName}
          placeholder={gr.newName}
          maxLength={60}
          className={inputClass}
          value={name}
          onChange={(ev) => setName(ev.target.value)}
        />
        <button type="button" className={buttonPrimary} onClick={create}>
          {gr.create}
        </button>
      </div>
      {groups.length === 0 ? (
        <p className="text-sm text-stone-500">{gr.none}</p>
      ) : (
        <ul className="space-y-1">
          {groups.map((grp) => (
            <li key={grp.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <Link
                href={`${base}?group=${encodeURIComponent(grp.name)}`}
                className={active === grp.name ? "font-semibold text-brand-700" : "hover:underline"}
              >
                {grp.name}{" "}
                <span className="text-xs text-stone-500">
                  ({plural(gr.guestsCount, grp.guests, locale)})
                </span>
              </Link>
              <span className="flex gap-1">
                <button
                  type="button"
                  className={btn}
                  onClick={async () => {
                    const next = window.prompt(gr.rename, grp.name);
                    if (!next || next === grp.name) return;
                    const r = await renameGroupAction(eventId, grp.id, next);
                    setError(r.error ? guestErrorText(t, r.error) : null);
                  }}
                >
                  {gr.rename}
                </button>
                <button
                  type="button"
                  className={`${btn} text-red-600`}
                  onClick={async () => {
                    if (!window.confirm(fmt(gr.confirmDelete, { name: grp.name }))) return;
                    const r = await deleteGroupAction(eventId, grp.id);
                    setError(r.error ? guestErrorText(t, r.error) : null);
                  }}
                >
                  {gr.delete}
                </button>
                <a
                  className={btn}
                  href={`${base}/export?group=${encodeURIComponent(grp.name)}`}
                  title={gr.exportGroup}
                >
                  CSV
                </a>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
