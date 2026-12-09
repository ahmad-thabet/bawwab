"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { setThemeAction } from "@/lib/theme-actions";
import { nextTheme, type Theme } from "@/lib/theme";
import { useI18n } from "@/i18n/provider";

/** Cycles auto, dark, light. Auto follows the device setting. */
export function ThemeToggle({ theme }: { theme: Theme }) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const label = { system: t.app.common.themeSystem, dark: t.app.common.themeDark, light: t.app.common.themeLight }[theme];
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await setThemeAction(nextTheme(theme));
          router.refresh();
        })
      }
      className="rounded-full px-3 py-1 text-sm font-medium text-stone-600 transition hover:bg-stone-100 hover:text-stone-900 disabled:opacity-50"
    >
      {label}
    </button>
  );
}
