"use client";

import { useState, type FormEvent } from "react";

import { addGuestAction, importGuestsAction } from "./actions";

const inputClass =
  "mt-1 block w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none";

export function AddGuestForm({ eventId }: { eventId: string }) {
  const [error, setError] = useState<string | null>(null);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = await addGuestAction(eventId, new FormData(form));
    setError(result.error ?? null);
    if (!result.error) form.reset();
  }
  return (
    <form onSubmit={onSubmit} className="mt-3 space-y-3">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div>
        <label htmlFor="name" className="text-sm font-medium">Name</label>
        <input id="name" name="name" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="group" className="text-sm font-medium">Group (optional)</label>
        <input id="group" name="group" className={inputClass} />
      </div>
      <div>
        <label htmlFor="notes" className="text-sm font-medium">Notes (optional)</label>
        <input id="notes" name="notes" className={inputClass} />
      </div>
      <button type="submit" className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white">
        Add guest
      </button>
    </form>
  );
}

export function ImportForm({ eventId }: { eventId: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  async function run(mode: "paste" | "csv", text: string) {
    const result = await importGuestsAction(eventId, mode, text);
    setIsError(Boolean(result.error));
    setMessage(
      result.error ?? `Imported ${result.imported ?? 0} guests.`,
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
        <label htmlFor="paste" className="text-sm font-medium">
          Paste a list (one name per line)
        </label>
        <textarea id="paste" rows={4} className={inputClass} />
        <button
          type="button"
          className="mt-2 rounded-md border border-neutral-300 px-3 py-2 text-sm"
          onClick={() =>
            run("paste", (document.getElementById("paste") as HTMLTextAreaElement).value)
          }
        >
          Import list
        </button>
      </div>
      <div>
        <label htmlFor="csv" className="text-sm font-medium">
          CSV file (name[,group][,notes], max 500 rows)
        </label>
        <input
          id="csv"
          type="file"
          accept=".csv,text/csv,text/plain"
          className="mt-1 block w-full text-sm"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (file.size > 500_000) {
              setIsError(true);
              setMessage("File too large (max 500 KB).");
              return;
            }
            await run("csv", await file.text());
          }}
        />
      </div>
    </div>
  );
}
