"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { setLocaleAction } from "@/i18n/actions";
import { useI18n } from "@/i18n/provider";

/** Small language switch for the login page and the account menu. */
export function LocaleSwitcher() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const target = locale === "ar" ? "en" : "ar";
  return (
    <button
      type="button"
      disabled={!ready || pending}
      lang={target}
      aria-label={t.app.common.switchLanguage}
      onClick={() =>
        start(async () => {
          await setLocaleAction(target);
          router.refresh();
        })
      }
      className="rounded-full px-3 py-1 text-sm font-medium text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 disabled:opacity-50"
    >
      {target === "ar" ? "العربية" : "English"}
    </button>
  );
}
