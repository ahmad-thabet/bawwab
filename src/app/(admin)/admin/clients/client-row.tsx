"use client";

import { useState } from "react";

import { AdminConfirmDialog } from "@/components/admin-confirm-dialog";

import type { ClientRow as Client } from "@/server/services/admin";

import { adminError } from "@/i18n/admin-errors";
import { useI18n } from "@/i18n/provider";
import { fmt } from "@/i18n/format";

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
  allowTwoFactor,
}: {
  client: Client;
  allowTwoFactor: boolean;
  packageName: string | null;
  packages: { id: string; name: string }[];
}) {
  const { t } = useI18n();
  const a = t.app.admin;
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
          <span className="ms-2 text-sm text-stone-500">{client.email}</span>
          <span className="ms-2 rounded-full bg-stone-100 px-2 py-0.5 text-xs">
            {client.role === "admin" ? a.roleAdmin : a.roleClient}
          </span>
          {packageName && (
            <span className="ms-2 rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-800">
              {packageName}
            </span>
          )}
          {client.disabled && (
            <span className="ms-2 rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-800">
              {a.disabled}
            </span>
          )}
        </div>
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
          <select
            aria-label={a.assignPackage}
            className="max-w-full rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-semibold text-stone-700 transition hover:border-brand-400 hover:text-brand-800"
            defaultValue=""
            onChange={async (e) => {
              if (!e.target.value) return;
              const result = await assignPackageAction(client.id, e.target.value);
              setMessage(
                result.error
                  ? adminError(t, result.error)
                  : fmt(a.assigned, { name: packageLabel(packages, e.target.value) }),
              );
              e.target.value = "";
            }}
          >
            <option value="" disabled>
              {a.assignPackage}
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
                fmt(a.promptPassword, { name: client.name }),
              );
              if (!password) return;
              const result = await resetPasswordAction(client.id, password);
              setMessage(
                result.error
                  ? adminError(t, result.error)
                  : result.emailed
                    ? a.resetOkEmailed
                    : result.emailFailed
                      ? a.resetEmailFailed
                      : a.resetOk,
              );
            }}
          >
            {a.resetPassword}
          </button>
          <button
            type="button"
            className={btn}
            onClick={async () => setInvite(await reinviteAction(client.id))}
          >
            {a.newInvite}
          </button>
          <button
            type="button"
            className={btn}
            onClick={() => setShowInvoiceForm((v) => !v)}
          >
            {a.newInvoice}
          </button>
          {client.disabled ? (
            <button type="button" className={btn} onClick={async () => {
              const result = await setDisabledAction(client.id, false);
              setMessage(result === "ok" ? a.enabledMsg : t.app.adminConfirm.failed);
            }}>{a.enable}</button>
          ) : (
            <AdminConfirmDialog
              className={btn}
              actionLabel={a.disable}
              detail={t.app.adminConfirm.disableClient}
              allowTwoFactor={allowTwoFactor}
              onConfirm={async (proof) => {
                const result = await setDisabledAction(client.id, true, proof);
                if (result === "ok") setMessage(a.disabledMsg);
                return result;
              }}
            />
          )}
        </div>
      </div>
      {invite?.error && <p className="mt-1 text-xs text-red-600">{adminError(t, invite.error)}</p>}
      {invite?.ok && <InviteBox state={invite} />}
      {showInvoiceForm && <InvoiceForm userId={client.id} packages={packages} />}
      {message && <p role="status" className="mt-1 text-xs text-stone-500">{message}</p>}
    </li>
  );
}

function packageLabel(
  packages: { id: string; name: string }[],
  id: string,
): string {
  return packages.find((p) => p.id === id)?.name ?? "package";
}
