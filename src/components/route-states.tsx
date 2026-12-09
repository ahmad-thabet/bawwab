"use client";

import { useI18n } from "@/i18n/provider";

/** Skeleton shown while a signed-in page loads. */
export function LoadingState() {
  const { t } = useI18n();
  return (
    <main
      className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6"
      aria-busy="true"
      aria-live="polite"
    >
      <p className="sr-only">{t.app.states.loading}</p>
      <div className="h-8 w-48 animate-pulse rounded-lg bg-stone-200" />
      <div className="mt-6 space-y-3">
        <div className="h-20 animate-pulse rounded-xl bg-stone-100" />
        <div className="h-20 animate-pulse rounded-xl bg-stone-100" />
        <div className="h-20 animate-pulse rounded-xl bg-stone-100" />
      </div>
    </main>
  );
}

/** Error boundary body: a plain message and a retry button. */
export function ErrorState({ reset }: { reset: () => void }) {
  const { t } = useI18n();
  const s = t.app.states;
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-16 text-center">
      <h1 className="text-xl font-bold">{s.errorTitle}</h1>
      <p className="mt-2 text-stone-600">{s.errorBody}</p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 rounded-full bg-brand-700 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-800"
      >
        {s.retry}
      </button>
    </main>
  );
}
