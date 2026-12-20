"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import { IcsDownloadLink } from "@/components/event-links";
import { buttonPrimary, inputClass, labelClass } from "@/components/ui";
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
    invalidParty: "Choose a valid number of guests.",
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
    invalidParty: "اختر عددًا صالحًا للضيوف.",
    error: "حدث خطأ ما. حاول مرة أخرى.",
  },
} as const;

function SubmitButton({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`${buttonPrimary} w-full`}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}

export function RsvpForm({
  code,
  locale,
  existing,
  icsUrl,
  maxPartySize,
  deadline,
}: {
  code: string;
  locale: "en" | "ar";
  existing: Pick<Rsvp, "status" | "partySize" | "note"> | null;
  icsUrl: string | null;
  maxPartySize: number | null;
  deadline: Date | null;
}) {
  const t = STRINGS[locale];
  const action = submitRsvpAction.bind(null, code);
  const [state, formAction] = useActionState<RsvpFormState, FormData>(action, {});
  const [selection, setSelection] = useState<"yes" | "no" | null>(existing?.status === "yes" || existing?.status === "no" ? existing.status : null);
  const [party, setParty] = useState(Math.max(1, existing?.partySize ?? 1));
  const [note, setNote] = useState(existing?.note ?? "");
  const cap = maxPartySize ?? 10;
  const attending = (state.confirmedStatus ?? existing?.status) === "yes";
  const invalidParty = state.error === "invalid_input";
  const deadlinePassed = deadline != null && new Date(deadline) < new Date();

  if (deadlinePassed && !existing) {
    return (
      <section className="mx-auto max-w-md p-6 text-center" dir={locale === "ar" ? "rtl" : "ltr"}>
        <p className="text-sm text-stone-500">{t.deadlinePassed}</p>
      </section>
    );
  }

  return (
    <section
      className="mx-auto max-w-md border-t border-stone-200 p-6"
      dir={locale === "ar" ? "rtl" : "ltr"}
    >
      <h2 className="text-center text-xl font-semibold">{t.heading}</h2>
      {state.saved && (
        <p role="status" className="mt-3 rounded-xl bg-brand-50 px-3 py-2 text-center text-sm text-brand-800">
          {t.thanks}
        </p>
      )}
      {attending && icsUrl && (
        <div className="mt-3 text-center">
          <IcsDownloadLink url={icsUrl} locale={locale} />
        </div>
      )}
      {state.error && (
        <p id="rsvp-error" role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-center text-sm text-red-800">
          {state.error === "deadline_passed"
            ? t.deadlinePassed
            : state.error === "rate_limited"
              ? t.rateLimited
              : invalidParty ? t.invalidParty : t.error}
        </p>
      )}
      <form key={state.revision ?? 0} action={formAction} className="mt-4 space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <label className="flex cursor-pointer items-center justify-center rounded-xl border border-stone-300 px-3 py-2 text-center text-sm font-medium transition motion-reduce:transition-none has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-800">
            <input
              type="radio"
              name="status"
              value="yes"
              checked={selection === "yes"}
              onChange={() => setSelection("yes")}
              required
              className="sr-only"
            />
            {t.yes}
          </label>
          <label className="flex cursor-pointer items-center justify-center rounded-xl border border-stone-300 px-3 py-2 text-center text-sm font-medium transition motion-reduce:transition-none has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:checked]:border-red-500 has-[:checked]:bg-red-50 has-[:checked]:text-red-700">
            <input
              type="radio"
              name="status"
              value="no"
              checked={selection === "no"}
              onChange={() => setSelection("no")}
              required
              className="sr-only"
            />
            {t.no}
          </label>
        </div>
        <div>
          <label htmlFor="partySize" className={labelClass}>
            {t.partySize}
          </label>
          <select
            id="partySize"
            name="partySize"
            aria-invalid={invalidParty || undefined}
            aria-describedby={invalidParty ? "rsvp-error" : undefined}
            value={party}
            onChange={(event) => setParty(Number(event.target.value))}
            className={inputClass}
          >
            {Array.from({ length: cap }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="note" className={labelClass}>
            {t.note}
          </label>
          <textarea
            id="note"
            name="note"
            rows={2}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className={inputClass}
          />
        </div>
        <SubmitButton
          label={state.saved || existing ? t.update : t.submit}
          pendingLabel={t.sending}
        />
      </form>
    </section>
  );
}
