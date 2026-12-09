"use client";

import { useState, type FormEvent } from "react";

import { useI18n } from "@/i18n/provider";
import { plural } from "@/i18n/format";

import { addGuestAction, importGuestsAction } from "./actions";
import { guestErrorText } from "./guest-errors";

import { buttonPrimary, buttonSecondary, inputClass, labelClass } from "@/components/ui";

export function AddGuestForm({ eventId }: { eventId: string }) {
  const { t } = useI18n();
  const g = t.app.guests;
  const [error, setError] = useState<string | null>(null);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = await addGuestAction(eventId, new FormData(form));
    setError(result.error ? guestErrorText(t, result.error) : null);
    if (!result.error) form.reset();
  }
  return (
    <form onSubmit={onSubmit} className="mt-3 space-y-3">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div>
        <label htmlFor="name" className={labelClass}>{g.name}</label>
        <input id="name" name="name" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="group" className={labelClass}>{g.group}</label>
        <input id="group" name="group" className={inputClass} />
      </div>
      <div>
        <label htmlFor="notes" className={labelClass}>{g.notes}</label>
        <input id="notes" name="notes" className={inputClass} />
      </div>
      <button type="submit" className={buttonPrimary}>
        {g.addGuest}
      </button>
    </form>
  );
}

export function ImportForm({ eventId }: { eventId: string }) {
  const { t, locale } = useI18n();
  const g = t.app.guests;
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  async function run(mode: "paste" | "csv", text: string) {
    const result = await importGuestsAction(eventId, mode, text);
    setIsError(Boolean(result.error));
    setMessage(
      result.error
        ? guestErrorText(t, result.error)
        : plural(g.imported, result.imported ?? 0, locale),
    );
  }

  return (
    <div className="mt-3 space-y-3">
      {message && (
        <p className={`text-sm ${isError ? "text-red-600" : "text-green-700"}`}>
          {message}
        </p>
      )}
      <div>
        <label htmlFor="paste" className={labelClass}>
          {g.pasteLabel}
        </label>
        <textarea id="paste" rows={4} className={inputClass} />
        <button
          type="button"
          className={`mt-2 ${buttonSecondary}`}
          onClick={() =>
            run("paste", (document.getElementById("paste") as HTMLTextAreaElement).value)
          }
        >
          {g.importList}
        </button>
      </div>
      <div>
        <label htmlFor="csv" className={labelClass}>
          {g.csvLabel}
        </label>
        <input
          id="csv"
          type="file"
          accept=".csv,text/csv,text/plain"
          className="mt-1 block w-full text-sm text-stone-600 file:me-3 file:rounded-full file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand-700 hover:file:bg-brand-100"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (file.size > 500_000) {
              setIsError(true);
              setMessage(g.fileTooLarge);
              return;
            }
            await run("csv", await file.text());
          }}
        />
      </div>
    </div>
  );
}
