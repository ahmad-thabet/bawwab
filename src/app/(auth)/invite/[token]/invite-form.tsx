"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";

import { buttonPrimary, inputClass, labelClass } from "@/components/ui";
import { getMessages, type Locale } from "@/i18n";

import { acceptInviteAction, type InviteFormState } from "./actions";

export function InviteForm({ token, locale }: { token: string; locale: Locale }) {
  const t = getMessages(locale).invite;
  const router = useRouter();
  const [state, formAction, pending] = useActionState<InviteFormState, FormData>(
    acceptInviteAction.bind(null, token),
    {},
  );
  useEffect(() => {
    if (state.done) router.push("/login");
  }, [state.done, router]);
  const message =
    state.error === "mismatch"
      ? t.mismatch
      : state.error === "too_short"
        ? t.tooShort
        : state.error === "too_many"
          ? t.tooMany
          : state.error
            ? t[state.error]
            : null;
  return (
    <form action={formAction} className="mt-4 space-y-4">
      {message && (
        <p className="text-sm text-red-600" role="alert">
          {message}
        </p>
      )}
      <div>
        <label htmlFor="password" className={labelClass}>{t.password}</label>
        <input id="password" name="password" type="password" minLength={8} required autoComplete="new-password" className={inputClass} />
        <p className="mt-1 text-xs text-stone-500">{t.passwordHint}</p>
      </div>
      <div>
        <label htmlFor="confirm" className={labelClass}>{t.confirm}</label>
        <input id="confirm" name="confirm" type="password" minLength={8} required autoComplete="new-password" className={inputClass} />
      </div>
      <button type="submit" disabled={pending} className={`${buttonPrimary} w-full`}>
        {pending ? t.saving : t.submit}
      </button>
    </form>
  );
}
