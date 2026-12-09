"use client";

import { useActionState } from "react";

import { adminError } from "@/i18n/admin-errors";
import { useI18n } from "@/i18n/provider";

import { createClientAction } from "./actions";
import { InviteBox } from "./invite-box";

const inputClass =
  "mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm shadow-sm transition placeholder:text-stone-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

export function ClientForm() {
  const { t } = useI18n();
  const a = t.app.admin;
  const [state, formAction, pending] = useActionState(createClientAction, {});
  return (
    <form action={formAction} className="mt-3 grid gap-3 sm:grid-cols-2">
      {state.error && <p className="text-sm text-red-600 sm:col-span-2">{adminError(t, state.error)}</p>}
      {state.ok && <InviteBox state={state} />}
      <div>
        <label htmlFor="name" className="text-sm font-medium">{a.name}</label>
        <input id="name" name="name" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="email" className="text-sm font-medium">{a.email}</label>
        <input id="email" name="email" type="email" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="locale" className="text-sm font-medium">{a.language}</label>
        <select id="locale" name="locale" className={inputClass}>
          <option value="en">{a.english}</option>
          <option value="ar">{a.arabic}</option>
        </select>
      </div>
      <details className="text-sm text-stone-600 sm:col-span-2">
        <summary className="cursor-pointer font-medium">
          {a.noInvite}
        </summary>
        <label htmlFor="password" className="mt-2 block text-sm font-medium">
          {a.tempPassword}
        </label>
        <input id="password" name="password" type="text" minLength={8} autoComplete="off" className={inputClass} />
      </details>
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800 disabled:opacity-50 sm:col-span-2"
      >
        {pending ? a.creating : a.createClient}
      </button>
    </form>
  );
}
