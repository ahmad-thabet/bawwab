"use client";

import { useState } from "react";

import type { ClientRow as Client } from "@/server/services/admin";

import {
  assignPackageAction,
  reinviteAction,
  type AdminFormState,
  resetPasswordAction,
  setDisabledAction,
} from "./actions";
import { InviteBox } from "./invite-box";
import { InvoiceForm } from "./invoice-form";

const btn = "rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-semibold text-stone-700 transition hover:border-brand-400 hover:text-brand-800";

export function ClientRow({
  client,
  packageName,
  packages,
}: {
  client: Client;
  packageName: string | null;
  packages: { id: string; name: string }[];
}) {
  const [message, setMessage] = useState<string | null>(null);
  const [invite, setInvite] = useState<AdminFormState | null>(null);
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  return (
    <li className="rounded-lg border border-stone-200 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 max-w-full">
          <span
            className={`font-medium ${client.disabled ? "line-through opacity-60" : ""}`}
          >
            {client.name}
          </span>
          <span className="ms-2 break-all text-sm text-stone-500">{client.email}</span>
          <span className="ms-2 rounded-full bg-stone-100 px-2 py-0.5 text-xs">
            {client.role}
          </span>
          {packageName && (
            <span className="ms-2 break-all rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-800">
              {packageName}
            </span>
          )}
          {client.disabled && (
            <span className="ms-2 rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-800">
              disabled
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <select
            className="rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-semibold text-stone-700 transition hover:border-brand-400 hover:text-brand-800"
            defaultValue=""
            onChange={async (e) => {
              if (!e.target.value) return;
              const result = await assignPackageAction(client.id, e.target.value);
              setMessage(result.error ?? `Assigned ${packageLabel(packages, e.target.value)}`);
              e.target.value = "";
            }}
          >
            <option value="" disabled>
              Assign package...
            </option>
            {packages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={btn}
            onClick={async () => {
              const password = window.prompt(
                `New temporary password for ${client.name} (min 8 chars):`,
              );
              if (!password) return;
              const result = await resetPasswordAction(client.id, password);
              setMessage(
                result.error ??
                  (result.emailed
                    ? "Password reset and emailed to the client."
                    : result.emailFailed
                      ? "Password reset, but the email failed to send."
                      : "Password reset."),
              );
            }}
          >
            Reset password
          </button>
          <button
            type="button"
            className={btn}
            onClick={async () => setInvite(await reinviteAction(client.id))}
          >
            New invite link
          </button>
          <button
            type="button"
            className={btn}
            onClick={() => setShowInvoiceForm((v) => !v)}
          >
            New invoice
          </button>
          <button
            type="button"
            className={btn}
            onClick={async () => {
              await setDisabledAction(client.id, !client.disabled);
              setMessage(client.disabled ? "Enabled." : "Disabled.");
            }}
          >
            {client.disabled ? "Enable" : "Disable"}
          </button>
        </div>
      </div>
      {invite?.error && <p className="mt-1 text-xs text-red-600">{invite.error}</p>}
      {invite?.ok && <InviteBox state={invite} />}
      {showInvoiceForm && <InvoiceForm userId={client.id} packages={packages} />}
      {message && <p className="mt-1 text-xs text-stone-500">{message}</p>}
    </li>
  );
}

function packageLabel(
  packages: { id: string; name: string }[],
  id: string,
): string {
  return packages.find((p) => p.id === id)?.name ?? "package";
}
