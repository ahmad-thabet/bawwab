"use client";

import { useActionState } from "react";

import { createPackageAction } from "./actions";

const inputClass =
  "mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm shadow-sm transition placeholder:text-stone-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

export function PackageForm() {
  const [state, formAction, pending] = useActionState(createPackageAction, {});
  return (
    <form action={formAction} className="mt-3 grid gap-3 sm:grid-cols-2">
      {state.error && <p className="text-sm text-red-600 sm:col-span-2">{state.error}</p>}
      {state.ok && (
        <p className="text-sm text-green-700 sm:col-span-2">Package created.</p>
      )}
      <div>
        <label htmlFor="name" className="text-sm font-medium">Name</label>
        <input id="name" name="name" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="priceNote" className="text-sm font-medium">Price note</label>
        <input id="priceNote" name="priceNote" className={inputClass} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="description" className="text-sm font-medium">Description</label>
        <input id="description" name="description" className={inputClass} />
      </div>
      <div>
        <label htmlFor="maxEvents" className="text-sm font-medium">Max events</label>
        <input id="maxEvents" name="maxEvents" type="number" min={1} required className={inputClass} />
      </div>
      <div>
        <label htmlFor="maxGuestsPerEvent" className="text-sm font-medium">
          Max guests per event
        </label>
        <input
          id="maxGuestsPerEvent"
          name="maxGuestsPerEvent"
          type="number"
          min={1}
          required
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="maxTotalGuests" className="text-sm font-medium">
          Max total guests (empty = unlimited)
        </label>
        <input id="maxTotalGuests" name="maxTotalGuests" type="number" min={1} className={inputClass} />
      </div>
      <div>
        <label htmlFor="durationDays" className="text-sm font-medium">
          Duration in days (empty = no expiry)
        </label>
        <input id="durationDays" name="durationDays" type="number" min={1} className={inputClass} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="allowedTemplates" className="text-sm font-medium">
          Allowed templates (comma-separated keys)
        </label>
        <input
          id="allowedTemplates"
          name="allowedTemplates"
          defaultValue="wedding-classic, birthday-fun"
          required
          className={inputClass}
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="personalLinks" defaultChecked />
        Personal links
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="csvImport" defaultChecked />
        CSV import
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="rsvp" defaultChecked />
        RSVP
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="uploads" />
        Image uploads
      </label>
      <div>
        <label htmlFor="maxUploadMb" className="text-sm font-medium">
          Upload storage in MB (empty = unlimited)
        </label>
        <input id="maxUploadMb" name="maxUploadMb" type="number" min={1} className={inputClass} />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800 disabled:opacity-50 sm:col-span-2"
      >
        {pending ? "Creating..." : "Create package"}
      </button>
    </form>
  );
}
