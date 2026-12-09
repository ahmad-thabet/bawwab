"use client";

import { useI18n } from "@/i18n/provider";

export function PrintButton() {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-full bg-brand-700 px-4 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800"
    >
      {t.app.admin.print}
    </button>
  );
}
