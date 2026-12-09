"use client";

import { useActionState } from "react";

import { useI18n } from "@/i18n/provider";
import { setupAction } from "./actions";
import { buttonPrimary, inputClass, labelClass } from "@/components/ui";

export function SetupForm() {
  const { t } = useI18n();
  const a = t.app.auth;
  const [state, formAction, pending] = useActionState(setupAction, {});
  return (
    <form action={formAction} className="mt-6 space-y-4">
      {state.error === "invalid_token" && (
        <p className="text-sm text-red-600">{a.invalidToken}</p>
      )}
      {state.error === "signup_failed" && (
        <p className="text-sm text-red-600">
          {a.setupFailed}
        </p>
      )}
      <div>
        <label htmlFor="token" className={labelClass}>
          {a.setupToken}
        </label>
        <input id="token" name="token" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="name" className={labelClass}>
          {a.name}
        </label>
        <input id="name" name="name" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="email" className={labelClass}>
          {a.email}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="password" className={labelClass}>
          {a.setupPassword}
        </label>
        <input
          id="password"
          name="password"
          type="password"
          minLength={8}
          required
          className={inputClass}
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className={`${buttonPrimary} w-full`}
      >
        {pending ? a.creating : a.createAdmin}
      </button>
    </form>
  );
}