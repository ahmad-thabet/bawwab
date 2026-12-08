"use client";

import { useActionState } from "react";

import { signupAction } from "./actions";

const inputClass =
  "mt-1 block w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none";

export function SignupForm() {
  const [state, formAction, pending] = useActionState(signupAction, {});
  if (state.ok) {
    return (
      <p className="mt-6 rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">
        Your account is ready. <a href="/login" className="underline">Sign in</a> to
        start building your invitation.
      </p>
    );
  }
  return (
    <form action={formAction} className="mt-6 space-y-4">
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <div>
        <label htmlFor="name" className="text-sm font-medium">Name</label>
        <input id="name" name="name" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="email" className="text-sm font-medium">Email</label>
        <input id="email" name="email" type="email" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="password" className="text-sm font-medium">Password</label>
        <input id="password" name="password" type="password" minLength={8} required className={inputClass} />
        <p className="mt-1 text-xs text-neutral-500">At least 8 characters.</p>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? "Creating account..." : "Create account"}
      </button>
    </form>
  );
}
