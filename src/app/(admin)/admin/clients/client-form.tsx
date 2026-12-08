"use client";

import { useActionState } from "react";

import { createClientAction } from "./actions";

const inputClass =
  "mt-1 block w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none";

export function ClientForm() {
  const [state, formAction, pending] = useActionState(createClientAction, {});
  return (
    <form action={formAction} className="mt-3 grid gap-3 sm:grid-cols-2">
      {state.error && <p className="text-sm text-red-600 sm:col-span-2">{state.error}</p>}
      {state.ok && (
        <p className="text-sm text-green-700 sm:col-span-2">Client created.</p>
      )}
      <div>
        <label htmlFor="name" className="text-sm font-medium">Name</label>
        <input id="name" name="name" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="email" className="text-sm font-medium">Email</label>
        <input id="email" name="email" type="email" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="password" className="text-sm font-medium">
          Temporary password
        </label>
        <input
          id="password"
          name="password"
          type="text"
          minLength={8}
          required
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="locale" className="text-sm font-medium">Language</label>
        <select id="locale" name="locale" className={inputClass}>
          <option value="en">English</option>
          <option value="ar">العربية</option>
        </select>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50 sm:col-span-2"
      >
        {pending ? "Creating..." : "Create client"}
      </button>
    </form>
  );
}
