"use client";

import { useState } from "react";

import { buttonSecondary, inputClass, labelClass } from "@/components/ui";
import type { Locale } from "@/i18n";
import { useI18n } from "@/i18n/provider";

export function TemplateFields({ templates }: { templates: { key: string; name: string }[] }) {
  const { locale, t } = useI18n();
  const d = t.app.dashboard;
  const [selected, setSelected] = useState(templates[0]?.key ?? "");
  const [language, setLanguage] = useState<Locale>(locale);
  const key = templates.some((item) => item.key === selected) ? selected : (templates[0]?.key ?? "");
  return (
    <>
      <div>
        <label htmlFor="templateKey" className={labelClass}>{d.fieldTemplate}</label>
        <select id="templateKey" name="templateKey" value={key} onChange={(e) => setSelected(e.target.value)} disabled={!key} required className={inputClass}>
          {templates.length === 0 && <option value="">{d.noTemplates}</option>}
          {templates.map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="locale" className={labelClass}>{d.fieldLanguage}</label>
        <select id="locale" name="locale" value={language} onChange={(e) => setLanguage(e.target.value === "ar" ? "ar" : "en")} className={inputClass}>
          <option value="en">English</option>
          <option value="ar">العربية</option>
        </select>
      </div>
      {key && (
        <a
          className={`${buttonSecondary} min-h-11 justify-self-start sm:col-span-2`}
          href={`/dashboard/templates/${encodeURIComponent(key)}?lang=${language}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {d.previewTemplateNewTab}
        </a>
      )}
    </>
  );
}
