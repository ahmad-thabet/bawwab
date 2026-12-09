"use client";

import { useActionState } from "react";

import { buttonPrimary, inputClass, labelClass } from "@/components/ui";

import { useI18n } from "@/i18n/provider";
import { changePasswordAction, type ChangePasswordState } from "./actions";

export function ChangePasswordForm() {
  const { t } = useI18n();
  const a = t.app.auth;
  const [state, formAction, pending] = useActionState<ChangePasswordState, FormData>(
    changePasswordAction,
    {},
  );
  return (
    <form action={formAction} className="mt-4 space-y-4">
      {state.error && (
        <p className="text-sm text-red-600" role="alert">
          {state.error === "short"
            ? a.errShort
            : state.error === "mismatch"
              ? a.errMismatch
              : state.error === "same"
                ? a.errSame
                : a.errCurrent}
        </p>
      )}
      <div>
        <label htmlFor="current" className={labelClass}>{a.currentTemp}</label>
        <input id="current" name="current" type="password" required autoComplete="current-password" className={inputClass} />
      </div>
      <div>
        <label htmlFor="password" className={labelClass}>{a.newPassword}</label>
        <input id="password" name="password" type="password" minLength={8} required autoComplete="new-password" className={inputClass} />
      </div>
      <div>
        <label htmlFor="confirm" className={labelClass}>{a.repeatPassword}</label>
        <input id="confirm" name="confirm" type="password" minLength={8} required autoComplete="new-password" className={inputClass} />
      </div>
      <button type="submit" disabled={pending} className={`${buttonPrimary} w-full`}>
        {pending ? a.saving : a.savePassword}
      </button>
    </form>
  );
}
