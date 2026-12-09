"use client";

import { useActionState } from "react";

import { createInvoiceAction } from "../invoices/actions";

const inputClass =
  "mt-1 block w-full rounded-md border border-stone-300 px-2 py-1 text-xs";

/** Inline form on a client row: issue a manual invoice for this client. */
export function InvoiceForm({
  userId,
  packages,
}: {
  userId: string;
  packages: { id: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState(createInvoiceAction, {});
  return (
    <form
      action={formAction}
      className="mt-2 grid gap-2 rounded-xl bg-sand-100 p-3 sm:grid-cols-4"
    >
      <input type="hidden" name="userId" value={userId} />
      {state.error && <p className="text-xs text-red-600 sm:col-span-4">{state.error}</p>}
      {state.ok && <p className="text-xs text-green-700 sm:col-span-4">Invoice created.</p>}
      <div>
        <label htmlFor={`amount-${userId}`} className="text-xs font-medium">
          Amount
        </label>
        <input
          id={`amount-${userId}`}
          name="amount"
          type="number"
          min={0}
          step={1}
          required
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor={`currency-${userId}`} className="text-xs font-medium">
          Currency
        </label>
        <input
          id={`currency-${userId}`}
          name="currency"
          defaultValue="ILS"
          maxLength={3}
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor={`package-${userId}`} className="text-xs font-medium">
          Package (optional)
        </label>
        <select id={`package-${userId}`} name="packageId" className={inputClass}>
          <option value="">No package change</option>
          {packages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`note-${userId}`} className="text-xs font-medium">
          Note (optional)
        </label>
        <input id={`note-${userId}`} name="note" className={inputClass} />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-brand-700 px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-800 disabled:opacity-50 sm:col-span-4 sm:justify-self-start"
      >
        {pending ? "Creating..." : "Create invoice"}
      </button>
    </form>
  );
}
