"use client";

import { useEffect, useId, useRef, useState } from "react";

import { useI18n } from "@/i18n/provider";
import type { AdminProof, ConfirmationResult } from "@/server/admin-confirmation";

import { buttonDanger, buttonSecondary, inputClass, labelClass } from "./ui";

export function AdminConfirmDialog({ actionLabel, detail, allowTwoFactor, onConfirm, className }: {
  actionLabel: string;
  detail: string;
  allowTwoFactor: boolean;
  onConfirm: (proof: AdminProof) => Promise<ConfirmationResult>;
  className?: string;
}) {
  const { t } = useI18n();
  const strings = t.app.adminConfirm;
  const title = useId();
  const description = useId();
  const credential = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [method, setMethod] = useState<AdminProof["method"]>("password");
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [error, setError] = useState<Exclude<ConfirmationResult, "ok"> | null>(null);
  useEffect(() => {
    if (error && !pending && dialog.current?.open) field.current?.focus();
  }, [error, pending]);
  return (
    <>
      <button type="button" ref={trigger} disabled={!ready} className={className ?? buttonDanger} onClick={() => dialog.current?.showModal()}>{actionLabel}</button>
      <dialog
        ref={dialog}
        aria-labelledby={title}
        aria-describedby={description}
        className="w-[calc(100%-2rem)] max-w-sm rounded-xl border border-stone-200 bg-white p-4 text-stone-900 shadow-card backdrop:bg-black/50 sm:p-6"
        onCancel={(event) => { if (pending) event.preventDefault(); }}
        onClose={() => {
          form.current?.reset();
          setMethod("password");
          setError(null);
          trigger.current?.focus();
        }}
      >
        <h2 id={title} className="text-lg font-semibold">{strings.title}</h2>
        <p id={description} className="mt-1 text-sm text-stone-600">{detail}</p>
        <form
          method="post"
          ref={form}
          className="mt-4 space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            if (pending) return;
            const data = new FormData(event.currentTarget);
            const value = String(data.get("confirmation") ?? "");
            setPending(true);
            setError(null);
            try {
              const response = await onConfirm({ method, value });
              if (response === "ok") dialog.current?.close();
              else setError(response);
            } catch {
              setError("failed");
            } finally {
              form.current?.reset();
              setPending(false);
            }
          }}
        >
          {allowTwoFactor && (
            <label className={`block ${labelClass}`}>
              {strings.method}
              <select value={method} className={inputClass} disabled={pending} onChange={(event) => { setMethod(event.target.value as AdminProof["method"]); setError(null); }}>
                <option value="password">{strings.password}</option>
                <option value="totp">{strings.totp}</option>
                <option value="backup">{strings.backup}</option>
              </select>
            </label>
          )}
          <div>
            <label htmlFor={credential} className={labelClass}>{strings[method]}</label>
            <input ref={field} id={credential} key={method} name="confirmation" type="password" inputMode={method === "totp" ? "numeric" : undefined} autoComplete={method === "password" ? "current-password" : "one-time-code"} autoFocus required maxLength={1024} disabled={pending} dir="ltr" className={inputClass} />
          </div>
          {error && <p role="alert" className="text-sm text-red-700">{strings[error]}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={buttonDanger} disabled={pending}>{pending ? strings.pending : strings.confirm}</button>
            <button type="button" className={buttonSecondary} disabled={pending} onClick={() => dialog.current?.close()}>{strings.cancel}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
