"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { AdminConfirmDialog } from "@/components/admin-confirm-dialog";
import { buttonDanger, buttonSecondary } from "@/components/ui";
import { useI18n } from "@/i18n/provider";

import { deleteEventAction } from "./actions";

/** Two-step delete: the first click only asks, the second deletes. */
export function DeleteEvent({ eventId, admin, allowTwoFactor }: { eventId: string; admin: boolean; allowTwoFactor: boolean }) {
  const { t } = useI18n();
  const d = t.app.deleteEvent;
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (admin) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 pb-10 sm:px-6">
        <AdminConfirmDialog actionLabel={d.start} detail={t.app.adminConfirm.deleteEvent} allowTwoFactor={allowTwoFactor} onConfirm={async (proof) => {
          const result = await deleteEventAction(eventId, proof);
          if (result.status === "saved") {
            router.push("/dashboard");
            return "ok";
          }
          return result.error === "limited" || result.error === "invalid" ? result.error : "failed";
        }} />
      </div>
    );
  }
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-10 sm:px-6">
      {!confirming ? (
        <button type="button" className={buttonDanger} onClick={() => setConfirming(true)}>
          {d.start}
        </button>
      ) : (
        <div role="alertdialog" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm">
          <p className="text-red-900">{d.warning}</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={busy}
              className={buttonDanger}
              onClick={async () => {
                setBusy(true);
                const r = await deleteEventAction(eventId);
                if (r.status === "saved") {
                  router.push("/dashboard");
                } else {
                  setError(true);
                  setBusy(false);
                }
              }}
            >
              {d.confirm}
            </button>
            <button type="button" className={buttonSecondary} onClick={() => setConfirming(false)}>
              {d.cancel}
            </button>
          </div>
          {error && <p className="mt-2 text-red-700">{d.failed}</p>}
        </div>
      )}
    </div>
  );
}
