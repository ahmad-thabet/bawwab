"use client";

import { useEffect, useState, type FormEvent } from "react";

import { useI18n } from "@/i18n/provider";
import { fmt, plural } from "@/i18n/format";

import {
  addGuestAction,
  importGuestsAction,
  previewImportAction,
  type PreviewState,
} from "./actions";
import { guestErrorText } from "./guest-errors";

import { buttonPrimary, buttonSecondary, inputClass, labelClass } from "@/components/ui";

export function AddGuestForm({ eventId, groups }: { eventId: string; groups: string[] }) {
  const { t } = useI18n();
  const g = t.app.guests;
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = await addGuestAction(eventId, new FormData(form));
    setError(result.error ? guestErrorText(t, result.error) : null);
    if (!result.error) form.reset();
  }
  return (
    <form onSubmit={onSubmit} className="mt-3 space-y-3">
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div>
        <label htmlFor="name" className={labelClass}>{g.name}</label>
        <input id="name" name="name" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="group" className={labelClass}>{g.group}</label>
        <input id="group" name="group" list="group-names" maxLength={60} className={inputClass} />
        <datalist id="group-names">
          {groups.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      </div>
      <div>
        <label htmlFor="notes" className={labelClass}>{g.notes}</label>
        <input id="notes" name="notes" className={inputClass} />
      </div>
      <div>
        <label htmlFor="phone" className={labelClass}>{g.phone}</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" dir="ltr" className={inputClass} />
      </div>
      <div>
        <label htmlFor="email" className={labelClass}>{g.email}</label>
        <input id="email" name="email" type="email" dir="ltr" className={inputClass} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input name="remindOptIn" type="checkbox" />
        {g.remindOptIn}
      </label>
      <button type="submit" disabled={!ready} className={buttonPrimary}>
        {g.addGuest}
      </button>
    </form>
  );
}

const SAMPLE_CSV = "name,group,notes,phone\nSara Example,Family,Plus one,15550100123\nOmar Example,Friends,,\n";

export function ImportForm({ eventId }: { eventId: string }) {
  const { t, locale } = useI18n();
  const g = t.app.guests;
  const p = t.app.preview;
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [pending, setPending] = useState<{ mode: "paste" | "csv"; text: string } | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);

  async function startPreview(mode: "paste" | "csv", text: string) {
    setMessage(null);
    const result = await previewImportAction(eventId, mode, text);
    if (result.error) {
      setIsError(true);
      setMessage(guestErrorText(t, result.error));
      setPreview(null);
      setPending(null);
      return;
    }
    setPending({ mode, text });
    setPreview(result);
  }

  async function confirm() {
    if (!pending) return;
    const result = await importGuestsAction(eventId, pending.mode, pending.text);
    setIsError(Boolean(result.error));
    setMessage(
      result.error
        ? guestErrorText(t, result.error)
        : plural(g.imported, result.imported ?? 0, locale),
    );
    if (!result.error) {
      setPending(null);
      setPreview(null);
    }
  }

  if (preview && pending) {
    const over =
      preview.remaining != null && (preview.total ?? 0) > preview.remaining;
    return (
      <div className="mt-3 space-y-3 text-sm">
        <h3 className="font-semibold">{p.title}</h3>
        <p>{plural(p.rows, preview.total ?? 0, locale)}</p>
        <p role={over ? "alert" : "status"} className={over ? "text-red-600" : "text-stone-600"}>
          {preview.remaining == null
            ? p.noLimit
            : fmt(over ? p.limitOver : p.limit, { n: preview.remaining })}
        </p>
        {(preview.duplicates?.length ?? 0) > 0 && (
          <p className="text-amber-700">
            {fmt(p.duplicates, { names: preview.duplicates!.slice(0, 10).join(", ") })}
          </p>
        )}
        {preview.rowErrors?.map((e, i) => (
          <p key={i} className="text-red-600">
            {e.code === "missing_name"
              ? fmt(p.errMissingName, { line: e.line })
              : fmt(p.errRowLimit, { max: preview.max ?? 500 })}
          </p>
        ))}
        <ul className="max-h-48 overflow-auto rounded-lg border border-stone-200 p-2">
          {preview.rows?.map((r, i) => (
            <li key={i} className="truncate">
              {r.name}
              {r.group && <span className="ms-2 text-xs text-stone-500">{r.group}</span>}
            </li>
          ))}
        </ul>
        {(preview.total ?? 0) > 50 && <p className="text-xs text-stone-500">{p.showingFirst}</p>}
        <div className="flex gap-2">
          <button type="button" className={buttonPrimary} disabled={over} onClick={confirm}>
            {fmt(p.confirm, { n: preview.total ?? 0 })}
          </button>
          <button
            type="button"
            className={buttonSecondary}
            onClick={() => {
              setPreview(null);
              setPending(null);
            }}
          >
            {p.back}
          </button>
        </div>
        {message && <p role={isError ? "alert" : "status"} className={isError ? "text-red-600" : "text-green-700"}>{message}</p>}
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-3">
      {message && (
        <p role={isError ? "alert" : "status"} className={`text-sm ${isError ? "text-red-600" : "text-green-700"}`}>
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
            startPreview("paste", (document.getElementById("paste") as HTMLTextAreaElement).value)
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
            await startPreview("csv", await file.text());
          }}
        />
        <button
          type="button"
          className="mt-2 text-xs font-medium text-brand-700 hover:underline"
          onClick={() => {
            const url = URL.createObjectURL(new Blob([SAMPLE_CSV], { type: "text/csv" }));
            const a = document.createElement("a");
            a.href = url;
            a.download = "sample-guests.csv";
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          {p.sample}
        </button>
      </div>
    </div>
  );
}
