"use client";

import { useState } from "react";

import { setTemplateEnabledAction } from "./actions";

export function TemplateToggle({
  templateKey,
  enabled,
}: {
  templateKey: string;
  enabled: boolean;
}) {
  const [on, setOn] = useState(enabled);
  return (
    <button
      type="button"
      className={`rounded-full px-3 py-1 text-xs font-medium ${
        on ? "bg-green-100 text-green-800" : "bg-neutral-100 text-neutral-600"
      }`}
      onClick={async () => {
        const next = !on;
        setOn(next);
        await setTemplateEnabledAction(templateKey, next);
      }}
    >
      {on ? "Enabled" : "Disabled"}
    </button>
  );
}
