"use client";

import { useActionState } from "react";

import { useI18n } from "@/i18n/provider";
import { signupAction } from "./actions";
import { buttonPrimary, inputClass, labelClass } from "@/components/ui";

export function SignupForm() {
  const { t } = useI18n();
  const a = t.app.auth;
  const [state, formAction, pending] = useActionState(signupAction, {});
  if (state.ok) {
    return (
      <p className="mt-6 rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">
        {a.accountReady}{" "}
        <a href="/login" className="underline">{a.accountReadyAction}</a>{" "}
        {a.accountReadyTail}
      </p>
    );
  }
  return (
    <form action={formAction} className="mt-6 space-y-4">
      {state.error && (
        <p className="text-sm text-red-600">
          {state.error === "cap_reached"
            ? a.signupFull
            : state.error === "email_taken"
              ? a.signupTaken
              : state.error === "rate_limited"
                ? a.signupRate
                : state.error === "disabled" || state.error === "no_trial_package"
                  ? a.signupClosed
                  : a.signupInvalid}
        </p>
      )}
      <div>
        <label htmlFor="name" className={labelClass}>{a.name}</label>
        <input id="name" name="name" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="email" className={labelClass}>{a.email}</label>
        <input id="email" name="email" type="email" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="password" className={labelClass}>{a.password}</label>
        <input id="password" name="password" type="password" minLength={8} required className={inputClass} />
        <p className="mt-1 text-xs text-stone-500">{a.passwordHint}</p>
      </div>
      <button
        type="submit"
        disabled={pending}
        className={`${buttonPrimary} w-full`}
      >
        {pending ? a.creatingAccount : a.createAccount}
      </button>
    </form>
  );
}