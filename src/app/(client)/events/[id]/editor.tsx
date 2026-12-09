"use client";

import { useEffect, useRef, useState } from "react";

import type { EventContent, TemplateField, TemplateManifest } from "@/templates/types";

import {
  publishEventAction,
  saveEventAction,
  unpublishEventAction,
  uploadImageAction,
} from "./actions";

import {
  badgeNeutral,
  badgeSuccess,
  buttonPrimary,
  buttonSecondary,
  buttonSmall,
  inputClass,
  labelClass,
} from "@/components/ui";

function ImageFieldInput({
  label,
  value,
  onChange,
  eventId,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  eventId: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <input
        aria-label={label}
        type="url"
        className={inputClass}
        maxLength={300}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="mt-1 flex items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setUploading(true);
            setError(null);
            const formData = new FormData();
            formData.set("file", file);
            const result = await uploadImageAction(eventId, formData);
            setUploading(false);
            if (result.error) setError(result.error);
            else if (result.url) onChange(result.url);
          }}
        />
        <button
          type="button"
          disabled={uploading}
          className={`${buttonSecondary} ${buttonSmall} disabled:opacity-50`}
          onClick={() => fileRef.current?.click()}
        >
          {uploading ? "Uploading..." : "Upload image"}
        </button>
        {error && <span className="text-xs text-red-600">{error}</span>}
      </div>
    </div>
  );
}

function FieldInput({
  field,
  value,
  onChange,
  label,
  eventId,
}: {
  field: TemplateField;
  value: string;
  onChange: (value: string) => void;
  label: string;
  eventId: string;
}) {
  if (field.type === "image") {
    return (
      <ImageFieldInput
        label={label}
        value={value}
        onChange={onChange}
        eventId={eventId}
      />
    );
  }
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
          className="mt-1 h-10 w-16 cursor-pointer rounded-lg border border-stone-300"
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
      // text, location (image fields render via ImageFieldInput above)
      return (
        <input
          aria-label={label}
          type="text"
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
  initialRsvpEnabled,
  initialRsvpDeadline,
  initialMaxPartySize,
  manifest,
  status: initialStatus,
  slug,
  appUrl,
}: {
  eventId: string;
  initialTitle: string;
  initialLocale: string;
  initialContent: EventContent;
  initialRsvpEnabled: boolean;
  initialRsvpDeadline: string | null; // yyyy-mm-dd
  initialMaxPartySize: number | null;
  manifest: TemplateManifest;
  status: string;
  slug: string;
  appUrl: string;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [locale, setLocale] = useState(initialLocale);
  const [rsvpEnabled, setRsvpEnabled] = useState(initialRsvpEnabled);
  const [rsvpDeadline, setRsvpDeadline] = useState(initialRsvpDeadline ?? "");
  const [maxPartySize, setMaxPartySize] = useState(
    initialMaxPartySize?.toString() ?? "",
  );
  const [content, setContent] = useState<EventContent>(initialContent);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [previewVersion, setPreviewVersion] = useState(0);
  const [status, setStatus] = useState(initialStatus);
  const publicUrl = `${appUrl}/i/${slug}`;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounced auto-save; the preview refreshes after each save.
  useEffect(() => {
    setSaveState("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const result = await saveEventAction({
        id: eventId,
        title,
        locale,
        content,
        rsvpEnabled,
        rsvpDeadline: rsvpDeadline || null,
        maxPartySize: maxPartySize ? Number(maxPartySize) : null,
      });
      setSaveState(result.status === "saved" ? "saved" : "error");
      if (result.status === "saved") setPreviewVersion((v) => v + 1);
    }, 600);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [eventId, title, locale, content, rsvpEnabled, rsvpDeadline, maxPartySize]);

  const labelLocale = (locale === "ar" ? "ar" : "en") as "en" | "ar";

  return (
    <main className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-2">
      <section className="min-w-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight">
              Edit invitation
            </h1>
            <a
              href={`/events/${eventId}/guests`}
              className={`${buttonSecondary} ${buttonSmall}`}
            >
              Guests
            </a>
          </div>
          <p className="flex flex-wrap items-center gap-2 text-sm text-stone-500">
            {saveState === "saving" && "Saving..."}
            {saveState === "saved" && "Saved"}
            {saveState === "error" && "Could not save"}
            <span className={status === "published" ? badgeSuccess : badgeNeutral}>
              {status}
            </span>
            {status === "draft" ? (
              <button
                type="button"
                onClick={async () => {
                  const r = await publishEventAction(eventId);
                  if (r.status === "saved") setStatus("published");
                }}
                className={`${buttonPrimary} ${buttonSmall}`}
              >
                Publish
              </button>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  const r = await unpublishEventAction(eventId);
                  if (r.status === "saved") setStatus("draft");
                }}
                className={`${buttonSecondary} ${buttonSmall}`}
              >
                Unpublish
              </button>
            )}
          </p>
        </div>
        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="title" className={labelClass}>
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
            <label htmlFor="locale" className={labelClass}>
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
          <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
            <label className="flex items-center gap-2 text-sm font-medium text-stone-700">
              <input
                type="checkbox"
                className="accent-brand-700"
                checked={rsvpEnabled}
                onChange={(e) => setRsvpEnabled(e.target.checked)}
              />
              Collect RSVPs on personal links
            </label>
            {rsvpEnabled && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rsvpDeadline" className={labelClass}>
                    RSVP deadline (optional)
                  </label>
                  <input
                    id="rsvpDeadline"
                    type="date"
                    className={inputClass}
                    value={rsvpDeadline}
                    onChange={(e) => setRsvpDeadline(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="maxPartySize" className={labelClass}>
                    Max party size (optional)
                  </label>
                  <input
                    id="maxPartySize"
                    type="number"
                    min={1}
                    max={100}
                    className={inputClass}
                    value={maxPartySize}
                    onChange={(e) => setMaxPartySize(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>
          {status === "published" && (
            <div className="rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm">
              <p className="font-medium text-brand-900">Your invitation is live</p>
              <div className="mt-1 flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate text-brand-800">{publicUrl}</code>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(publicUrl)}
                  className={`${buttonSecondary} ${buttonSmall}`}
                >
                  Copy
                </button>
              </div>
            </div>
          )}
          {manifest.fields.map((field) => (
            <div key={field.id}>
              <label className={labelClass}>
                {field.label[labelLocale] ?? field.label.en}
                {field.required && <span className="text-red-600"> *</span>}
              </label>
              <FieldInput
                field={field}
                label={field.label.en}
                eventId={eventId}
                value={content[field.id] ?? ""}
                onChange={(value) =>
                  setContent((c) => ({ ...c, [field.id]: value }))
                }
              />
            </div>
          ))}
        </div>
      </section>
      <section aria-label="Preview" className="min-w-0">
        <h2 className="mb-3 text-sm font-semibold text-stone-700 lg:hidden">Preview</h2>
        <div className="lg:sticky lg:top-6">
          <div className="mx-auto w-full max-w-[390px] rounded-[2rem] border-8 border-neutral-900 bg-white shadow-xl">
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
