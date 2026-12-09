"use client";

import { useActionState } from "react";

import { adminError } from "@/i18n/admin-errors";
import { useI18n } from "@/i18n/provider";

import { saveSettingsAction } from "./actions";

const inputClass =
  "mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm shadow-sm transition placeholder:text-stone-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

export function SettingsForm({
  siteName,
  logoUrl,
  defaultLocale,
  signupEnabled,
  trialPackageId,
  signupDailyCap,
  packages,
}: {
  siteName: string;
  logoUrl: string;
  defaultLocale: string;
  signupEnabled: boolean;
  trialPackageId: string;
  signupDailyCap: string;
  packages: { id: string; name: string }[];
}) {
  const { t } = useI18n();
  const a = t.app.admin;
  const [state, formAction, pending] = useActionState(saveSettingsAction, {});
  return (
    <form action={formAction} className="mt-6 grid gap-4">
      {state.error && <p className="text-sm text-red-600">{adminError(t, state.error)}</p>}
      {state.ok && <p className="text-sm text-green-700">{a.saved}</p>}
      <div>
        <label htmlFor="site_name" className="text-sm font-medium">{a.siteName}</label>
        <input id="site_name" name="site_name" defaultValue={siteName} required className={inputClass} />
      </div>
      <div>
        <label htmlFor="logo_url" className="text-sm font-medium">{a.logoUrl}</label>
        <input id="logo_url" name="logo_url" type="url" defaultValue={logoUrl} className={inputClass} />
      </div>
      <div>
        <label htmlFor="default_locale" className="text-sm font-medium">
          {a.defaultLanguage}
        </label>
        <select id="default_locale" name="default_locale" defaultValue={defaultLocale} className={inputClass}>
          <option value="en">{a.english}</option>
          <option value="ar">{a.arabic}</option>
        </select>
      </div>
      <fieldset className="rounded-md border border-stone-200 p-4">
        <legend className="px-1 text-sm font-semibold">{a.selfSignup}</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="signup_enabled" defaultChecked={signupEnabled} />
          {a.openSignup}
        </label>
        <div className="mt-3">
          <label htmlFor="trial_package_id" className="text-sm font-medium">
            {a.trialPackage}
          </label>
          <select
            id="trial_package_id"
            name="trial_package_id"
            defaultValue={trialPackageId}
            className={inputClass}
          >
            <option value="">{a.noneClosed}</option>
            {packages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-3">
          <label htmlFor="signup_daily_cap" className="text-sm font-medium">
            {a.dailyCap}
          </label>
          <input
            id="signup_daily_cap"
            name="signup_daily_cap"
            type="number"
            min={1}
            defaultValue={signupDailyCap}
            className={inputClass}
          />
        </div>
      </fieldset>
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800 disabled:opacity-50"
      >
        {pending ? a.saving : a.saveSettings}
      </button>
    </form>
  );
}
