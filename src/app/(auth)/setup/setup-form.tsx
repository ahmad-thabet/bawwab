"use client";

import { useActionState } from "react";

import { setupAction } from "./actions";
import { buttonPrimary, inputClass, labelClass } from "@/components/ui";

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
        <label htmlFor="token" className={labelClass}>
          Setup token
        </label>
        <input id="token" name="token" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="name" className={labelClass}>
          Name
        </label>
        <input id="name" name="name" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="email" className={labelClass}>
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
        <label htmlFor="password" className={labelClass}>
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
        className={`${buttonPrimary} w-full`}
      >
        {pending ? "Creating..." : "Create admin"}
      </button>
    </form>
  );
}