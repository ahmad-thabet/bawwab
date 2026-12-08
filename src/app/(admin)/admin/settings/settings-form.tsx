"use client";

import { useActionState } from "react";

import { saveSettingsAction } from "./actions";

const inputClass =
  "mt-1 block w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none";

export function SettingsForm({
  siteName,
  logoUrl,
  defaultLocale,
}: {
  siteName: string;
  logoUrl: string;
  defaultLocale: string;
}) {
  const [state, formAction, pending] = useActionState(saveSettingsAction, {});
  return (
    <form action={formAction} className="mt-6 grid gap-4">
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.ok && <p className="text-sm text-green-700">Settings saved.</p>}
      <div>
        <label htmlFor="site_name" className="text-sm font-medium">Site name</label>
        <input id="site_name" name="site_name" defaultValue={siteName} required className={inputClass} />
      </div>
      <div>
        <label htmlFor="logo_url" className="text-sm font-medium">Logo URL</label>
        <input id="logo_url" name="logo_url" type="url" defaultValue={logoUrl} className={inputClass} />
      </div>
      <div>
        <label htmlFor="default_locale" className="text-sm font-medium">
          Default language
        </label>
        <select id="default_locale" name="default_locale" defaultValue={defaultLocale} className={inputClass}>
          <option value="en">English</option>
          <option value="ar">العربية</option>
        </select>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? "Saving..." : "Save settings"}
      </button>
    </form>
  );
}
