"use client";

import { useState } from "react";

import type { AdminFormState } from "./actions";

const btn =
  "rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-semibold text-stone-700 transition hover:border-brand-400 hover:text-brand-800";

/** Shows a one-time invite link with copy and WhatsApp buttons. */
export function InviteBox({ state }: { state: AdminFormState }) {
  const [copied, setCopied] = useState(false);
  if (!state.inviteUrl) return null;
  return (
    <div className="mt-2 rounded-lg border border-brand-200 bg-brand-50 p-3 text-sm sm:col-span-2">
      <p className="font-medium text-brand-900">Invite link (shown once, valid 7 days)</p>
      <p className="mt-1 break-all font-mono text-xs">{state.inviteUrl}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className={btn}
          onClick={async () => {
            await navigator.clipboard.writeText(state.inviteUrl!);
            setCopied(true);
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </button>
        {state.whatsappUrl && (
          <a className={btn} href={state.whatsappUrl} target="_blank" rel="noreferrer noopener">
            Send by WhatsApp
          </a>
        )}
      </div>
      <p className="mt-2 text-xs text-stone-600">
        {state.emailed
          ? "The link was also emailed to the client."
          : state.emailFailed
            ? "Email sending failed. Share the link yourself."
            : "Email is not set up, so share the link yourself."}
      </p>
    </div>
  );
}
