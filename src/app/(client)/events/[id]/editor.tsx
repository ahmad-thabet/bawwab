"use client";

import { useEffect, useRef, useState } from "react";

import type { EventContent, TemplateField, TemplateManifest } from "@/templates/types";

import { saveEventAction } from "./actions";

const inputClass =
  "mt-1 block w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none";

function FieldInput({
  field,
  value,
  onChange,
  label,
}: {
  field: TemplateField;
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  switch (field.type) {
    case "longtext":
      return (
        <textarea
          aria-label={label}
          className={inputClass}
          rows={4}
          maxLength={field.constraints?.maxLength ?? 2000}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case "date":
      return (
        <input aria-label={label} type="date" className={inputClass} value={value} onChange={(e) => onChange(e.target.value)} />
      );
    case "time":
      return (
        <input aria-label={label} type="time" className={inputClass} value={value} onChange={(e) => onChange(e.target.value)} />
      );
    case "color":
      return (
        <input
          aria-label={label}
          type="color"
          className="mt-1 h-10 w-16 cursor-pointer rounded-md border border-neutral-300"
          value={value || "#000000"}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case "select":
      return (
        <select aria-label={label} className={inputClass} value={value} onChange={(e) => onChange(e.target.value)}>
          {(field.constraints?.values ?? []).map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      );
    default:
      // text, location, image (image is a URL field in the MVP)
      return (
        <input
          aria-label={label}
          type={field.type === "image" ? "url" : "text"}
          className={inputClass}
          maxLength={field.constraints?.maxLength ?? 300}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}

export function Editor({
  eventId,
  initialTitle,
  initialLocale,
  initialContent,
  manifest,
  status,
}: {
  eventId: string;
  initialTitle: string;
  initialLocale: string;
  initialContent: EventContent;
  manifest: TemplateManifest;
  status: string;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [locale, setLocale] = useState(initialLocale);
  const [content, setContent] = useState<EventContent>(initialContent);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [previewVersion, setPreviewVersion] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounced auto-save; the preview refreshes after each save.
  useEffect(() => {
    setSaveState("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const result = await saveEventAction({ id: eventId, title, locale, content });
      setSaveState(result.status === "saved" ? "saved" : "error");
      if (result.status === "saved") setPreviewVersion((v) => v + 1);
    }, 600);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [eventId, title, locale, content]);

  const labelLocale = (locale === "ar" ? "ar" : "en") as "en" | "ar";

  return (
    <main className="mx-auto grid max-w-6xl gap-8 p-6 lg:grid-cols-2">
      <section>
        <div className="flex items-baseline justify-between">
          <h1 className="text-xl font-bold">Edit invitation</h1>
          <p className="text-sm text-neutral-500">
            {saveState === "saving" && "Saving..."}
            {saveState === "saved" && "Saved"}
            {saveState === "error" && "Could not save"}
            <span className="ms-2 rounded-full bg-neutral-100 px-2 py-0.5 text-xs">
              {status}
            </span>
          </p>
        </div>
        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="title" className="text-sm font-medium">
              Event title
            </label>
            <input
              id="title"
              className={inputClass}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="locale" className="text-sm font-medium">
              Invitation language
            </label>
            <select
              id="locale"
              className={inputClass}
              value={locale}
              onChange={(e) => setLocale(e.target.value)}
            >
              <option value="en">English</option>
              <option value="ar">العربية</option>
            </select>
          </div>
          {manifest.fields.map((field) => (
            <div key={field.id}>
              <label className="text-sm font-medium">
                {field.label[labelLocale] ?? field.label.en}
                {field.required && <span className="text-red-600"> *</span>}
              </label>
              <FieldInput
                field={field}
                label={field.label.en}
                value={content[field.id] ?? ""}
                onChange={(value) =>
                  setContent((c) => ({ ...c, [field.id]: value }))
                }
              />
            </div>
          ))}
        </div>
      </section>
      <section aria-label="Preview">
        <div className="lg:sticky lg:top-6">
          <div className="mx-auto w-[390px] max-w-full rounded-[2rem] border-8 border-neutral-900 bg-white shadow-xl">
            <iframe
              key={previewVersion}
              title="Invitation preview"
              src={`/preview/${eventId}?v=${previewVersion}`}
              className="h-[700px] w-full rounded-[1.6rem]"
            />
          </div>
        </div>
      </section>
    </main>
  );
}
