"use client";

import { useActionState, useState } from "react";

import type { CustomDomain } from "@/server/services/domains";

import { addDomainAction, removeDomainAction, verifyDomainAction } from "./actions";

const inputClass =
  "mt-1 block w-full rounded-md border border-stone-300 px-3 py-2 text-sm";
const btn = "rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-semibold text-stone-700 transition hover:border-brand-400 hover:text-brand-800";

export function DomainForm({
  events,
  clients,
  vercelConfigured,
}: {
  events: { id: string; title: string; clientName: string }[];
  clients: { id: string; name: string }[];
  vercelConfigured: boolean;
}) {
  const [state, formAction, pending] = useActionState(addDomainAction, {});
  return (
    <form action={formAction} className="mt-3 grid gap-3 sm:grid-cols-3">
      {state.error && <p className="text-sm text-red-600 sm:col-span-3">{state.error}</p>}
      {state.ok && (
        <p className="text-sm text-green-700 sm:col-span-3">Domain added.</p>
      )}
      <div>
        <label htmlFor="host" className="text-sm font-medium">
          Host
        </label>
        <input
          id="host"
          name="host"
          placeholder="invites.example.com"
          required
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="target" className="text-sm font-medium">
          Points to
        </label>
        <select id="target" name="target" required className={inputClass}>
          <option value="">Pick an event or client...</option>
          <optgroup label="Events">
            {events.map((e) => (
              <option key={e.id} value={`event:${e.id}`}>
                {e.title} ({e.clientName})
              </option>
            ))}
          </optgroup>
          <optgroup label="Clients">
            {clients.map((c) => (
              <option key={c.id} value={`client:${c.id}`}>
                {c.name} (latest published event)
              </option>
            ))}
          </optgroup>
        </select>
      </div>
      <div className="flex items-end">
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800 disabled:opacity-50"
        >
          {pending ? "Adding..." : "Add domain"}
        </button>
      </div>
      {!vercelConfigured && (
        <p className="text-xs text-stone-500 sm:col-span-3">
          Vercel integration is off (no VERCEL_TOKEN/VERCEL_PROJECT_ID). Domains
          are stored now and can be registered and verified once the operator
          configures the provider.
        </p>
      )}
    </form>
  );
}

export function DomainRow({ domain }: { domain: CustomDomain }) {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <li className="rounded-lg border border-stone-200 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-sm">{domain.host}</span>
          <span
            className={`ms-2 rounded-full px-2 py-0.5 text-xs ${
              domain.verifiedAt
                ? "bg-green-100 text-green-800"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {domain.verifiedAt ? "verified" : "unverified"}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {!domain.verifiedAt && (
            <button
              type="button"
              className={btn}
              onClick={async () => {
                const result = await verifyDomainAction(domain.id);
                setMessage(result.error ?? "Verified.");
              }}
            >
              Verify
            </button>
          )}
          <button
            type="button"
            className={btn}
            onClick={async () => {
              if (!window.confirm(`Remove ${domain.host}?`)) return;
              await removeDomainAction(domain.id);
              setMessage("Removed.");
            }}
          >
            Remove
          </button>
        </div>
      </div>
      {message && <p className="mt-1 text-xs text-stone-500">{message}</p>}
    </li>
  );
}
