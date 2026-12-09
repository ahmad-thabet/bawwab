"use client";

import { useState } from "react";

import { useI18n } from "@/i18n/provider";

import { setTemplateEnabledAction } from "./actions";

export function TemplateToggle({
  templateKey,
  enabled,
}: {
  templateKey: string;
  enabled: boolean;
}) {
  const { t } = useI18n();
  const [on, setOn] = useState(enabled);
  return (
    <button
      type="button"
      className={`rounded-full px-3 py-1 text-xs font-medium ${
        on ? "bg-green-100 text-green-800" : "bg-stone-100 text-stone-600"
      }`}
      onClick={async () => {
        const next = !on;
        setOn(next);
        await setTemplateEnabledAction(templateKey, next);
      }}
    >
      {on ? t.app.admin.enabled : t.app.admin.disabledTpl}
    </button>
  );
}
