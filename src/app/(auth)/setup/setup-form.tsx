"use client";

import { useActionState } from "react";

import { setupAction } from "./actions";

const inputClass =
  "mt-1 block w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none";

export function SetupForm() {
  const [state, formAction, pending] = useActionState(setupAction, {});
  return (
    <form action={formAction} className="mt-6 space-y-4">
      {state.error === "invalid_token" && (
        <p className="text-sm text-red-600">Invalid setup token.</p>
      )}
      {state.error === "signup_failed" && (
        <p className="text-sm text-red-600">
          Could not create the account. Check the details and try again.
        </p>
      )}
      <div>
        <label htmlFor="token" className="text-sm font-medium">
          Setup token
        </label>
        <input id="token" name="token" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="name" className="text-sm font-medium">
          Name
        </label>
        <input id="name" name="name" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="email" className="text-sm font-medium">
          Email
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
        <label htmlFor="password" className="text-sm font-medium">
          Password (min 8 characters)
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
        className="w-full rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? "Creating..." : "Create admin"}
      </button>
    </form>
  );
}
