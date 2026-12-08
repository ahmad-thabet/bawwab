"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import type { Rsvp } from "@/server/services/rsvp";

import { submitRsvpAction, type RsvpFormState } from "./rsvp-actions";

const STRINGS = {
  en: {
    heading: "Will you join us?",
    yes: "Joyfully accept",
    no: "Regretfully decline",
    partySize: "Number of guests",
    note: "Note (optional)",
    submit: "Send RSVP",
    sending: "Sending...",
    thanks: "Thank you! Your response was saved.",
    update: "Update response",
    deadlinePassed: "The RSVP deadline has passed.",
    rateLimited: "Too many attempts. Please wait a minute and try again.",
    error: "Something went wrong. Please try again.",
  },
  ar: {
    heading: "هل ستشاركنا؟",
    yes: "أقبل بفرح",
    no: "أعتذر عن الحضور",
    partySize: "عدد الضيوف",
    note: "ملاحظة (اختياري)",
    submit: "أرسل الرد",
    sending: "جارٍ الإرسال...",
    thanks: "شكرًا! تم حفظ ردّك.",
    update: "تحديث الرد",
    deadlinePassed: "انتهى موعد الرد على الدعوة.",
    rateLimited: "محاولات كثيرة. انتظر دقيقة ثم حاول مرة أخرى.",
    error: "حدث خطأ ما. حاول مرة أخرى.",
  },
} as const;

function SubmitButton({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}

export function RsvpForm({
  code,
  locale,
  existing,
  maxPartySize,
  deadline,
}: {
  code: string;
  locale: "en" | "ar";
  existing: Pick<Rsvp, "status" | "partySize" | "note"> | null;
  maxPartySize: number | null;
  deadline: Date | null;
}) {
  const t = STRINGS[locale];
  const action = submitRsvpAction.bind(null, code);
  const [state, formAction] = useActionState<RsvpFormState, FormData>(action, {});
  const cap = maxPartySize ?? 10;
  const deadlinePassed = deadline != null && new Date(deadline) < new Date();

  if (deadlinePassed && !existing) {
    return (
      <section className="mx-auto max-w-md p-6 text-center" dir={locale === "ar" ? "rtl" : "ltr"}>
        <p className="text-sm text-neutral-500">{t.deadlinePassed}</p>
      </section>
    );
  }

  return (
    <section
      className="mx-auto max-w-md border-t border-neutral-200 p-6"
      dir={locale === "ar" ? "rtl" : "ltr"}
    >
      <h2 className="text-center text-xl font-semibold">{t.heading}</h2>
      {state.saved && (
        <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-center text-sm text-green-800">
          {t.thanks}
        </p>
      )}
      {state.error && (
        <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-center text-sm text-red-800">
          {state.error === "deadline_passed"
            ? t.deadlinePassed
            : state.error === "rate_limited"
              ? t.rateLimited
              : t.error}
        </p>
      )}
      <form action={formAction} className="mt-4 space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <label className="flex cursor-pointer items-center justify-center rounded-md border border-neutral-300 px-3 py-2 text-sm has-checked:border-green-600 has-checked:bg-green-50">
            <input
              type="radio"
              name="status"
              value="yes"
              defaultChecked={existing?.status === "yes"}
              required
              className="sr-only"
            />
            {t.yes}
          </label>
          <label className="flex cursor-pointer items-center justify-center rounded-md border border-neutral-300 px-3 py-2 text-sm has-checked:border-red-600 has-checked:bg-red-50">
            <input
              type="radio"
              name="status"
              value="no"
              defaultChecked={existing?.status === "no"}
              required
              className="sr-only"
            />
            {t.no}
          </label>
        </div>
        <div>
          <label htmlFor="partySize" className="text-sm font-medium">
            {t.partySize}
          </label>
          <select
            id="partySize"
            name="partySize"
            defaultValue={existing?.partySize ?? 1}
            className="mt-1 block w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          >
            {Array.from({ length: cap }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="note" className="text-sm font-medium">
            {t.note}
          </label>
          <textarea
            id="note"
            name="note"
            rows={2}
            maxLength={500}
            defaultValue={existing?.note ?? ""}
            className="mt-1 block w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <SubmitButton
          label={existing ? t.update : t.submit}
          pendingLabel={t.sending}
        />
      </form>
    </section>
  );
}
