"use client";

import { DEFAULT_TEMPLATES, MESSAGE_MAX, checkMessageTemplate, shareMessage } from "@/lib/share";
import { useEffect, useMemo, useRef, useState } from "react";

import { useI18n } from "@/i18n/provider";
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

function uploadError(e: Record<string, string>, code: string): string {
  const map: Record<string, string> = {
    too_many: e.upTooMany,
    choose_file: e.upChoose,
    feature_off: e.upFeatureOff,
    invalid_type: e.upInvalidType,
    file_too_large: e.upTooLarge,
    limit_exceeded: e.upLimit,
    store_unavailable: e.upStore,
    not_found: e.errNotFound,
  };
  return map[code] ?? e.errGeneric;
}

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
  const { t } = useI18n();
  const e = t.app.editor;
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
          onChange={async (ev) => {
            const file = ev.target.files?.[0];
            ev.target.value = "";
            if (!file) return;
            setUploading(true);
            setError(null);
            const formData = new FormData();
            formData.set("file", file);
            const result = await uploadImageAction(eventId, formData);
            setUploading(false);
            if (result.error) setError(uploadError(e, result.error));
            else if (result.url) onChange(result.url);
          }}
        />
        <button
          type="button"
          disabled={uploading}
          className={`${buttonSecondary} ${buttonSmall} disabled:opacity-50`}
          onClick={() => fileRef.current?.click()}
        >
          {uploading ? e.uploading : e.uploadImage}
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
  initialTimeZone,
  initialMessageEn,
  initialMessageAr,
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
  initialTimeZone: string | null;
  initialMessageEn: string | null;
  initialMessageAr: string | null;
  manifest: TemplateManifest;
  status: string;
  slug: string;
  appUrl: string;
}) {
  const { t, locale: uiLocale } = useI18n();
  const e = t.app.editor;
  const [actionError, setActionError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [title, setTitle] = useState(initialTitle);
  const [locale, setLocale] = useState(initialLocale);
  const [rsvpEnabled, setRsvpEnabled] = useState(initialRsvpEnabled);
  const [rsvpDeadline, setRsvpDeadline] = useState(initialRsvpDeadline ?? "");
  const [maxPartySize, setMaxPartySize] = useState(
    initialMaxPartySize?.toString() ?? "",
  );
  const [timeZone, setTimeZone] = useState(initialTimeZone ?? "");
  const [messageEn, setMessageEn] = useState(initialMessageEn ?? "");
  const [messageAr, setMessageAr] = useState(initialMessageAr ?? "");
  const zones = useMemo(() => Intl.supportedValuesOf("timeZone"), []);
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
        timeZone: timeZone || null,
        messageEn: messageEn || null,
        messageAr: messageAr || null,
      });
      setSaveState(result.status === "saved" ? "saved" : "error");
      if (result.status === "saved") setPreviewVersion((v) => v + 1);
    }, 600);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [eventId, title, locale, content, rsvpEnabled, rsvpDeadline, maxPartySize, timeZone, messageEn, messageAr]);

  const labelLocale = uiLocale;
  const errorText = (code?: string) =>
    ({
      invalid_content: e.errInvalidContent,
      invalid_message: e.errInvalidMessage,
      no_subscription: e.errNoSubscription,
      limit_exceeded: e.errLimit,
      not_found: e.errNotFound,
    })[code ?? ""] ?? e.errGeneric;

  return (
    <main className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-2">
      <section className="min-w-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight">
              {e.heading}
            </h1>
            <a
              href={`/events/${eventId}/guests`}
              className={`${buttonSecondary} ${buttonSmall}`}
            >
              {e.guests}
            </a>
            <a
              href={`/events/${eventId}/summary`}
              className={`${buttonSecondary} ${buttonSmall}`}
            >
              {t.app.summary.link}
            </a>
          </div>
          <p className="flex flex-wrap items-center gap-2 text-sm text-stone-500">
            <span role="status" aria-live="polite">
              {saveState === "saving" && e.saving}
              {saveState === "saved" && e.saved}
              {saveState === "error" && e.saveError}
            </span>
            <span className={status === "published" ? badgeSuccess : badgeNeutral}>
              {status === "published" ? e.statusPublished : e.statusDraft}
            </span>
            {status === "draft" ? (
              <button
                type="button"
                onClick={async () => {
                  const r = await publishEventAction(eventId);
                  if (r.status === "saved") {
                    setStatus("published");
                    setActionError(null);
                  } else setActionError(errorText(r.error));
                }}
                className={`${buttonPrimary} ${buttonSmall}`}
              >
                {e.publish}
              </button>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  const r = await unpublishEventAction(eventId);
                  if (r.status === "saved") {
                    setStatus("draft");
                    setActionError(null);
                  } else setActionError(errorText(r.error));
                }}
                className={`${buttonSecondary} ${buttonSmall}`}
              >
                {e.unpublish}
              </button>
            )}
          </p>
        </div>
        {actionError && (
          <p role="alert" className="mt-2 text-sm text-red-600">
            {actionError}
          </p>
        )}
        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="title" className={labelClass}>
              {e.eventTitle}
            </label>
            <input
              id="title"
              className={inputClass}
              value={title}
              onChange={(ev) => setTitle(ev.target.value)}
            />
          </div>
          <div>
            <label htmlFor="locale" className={labelClass}>
              {e.language}
            </label>
            <select
              id="locale"
              className={inputClass}
              value={locale}
              onChange={(ev) => setLocale(ev.target.value)}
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
                onChange={(ev) => setRsvpEnabled(ev.target.checked)}
              />
              {e.rsvpToggle}
            </label>
            {rsvpEnabled && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rsvpDeadline" className={labelClass}>
                    {e.rsvpDeadline}
                  </label>
                  <input
                    id="rsvpDeadline"
                    type="date"
                    className={inputClass}
                    value={rsvpDeadline}
                    onChange={(ev) => setRsvpDeadline(ev.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="maxPartySize" className={labelClass}>
                    {e.maxParty}
                  </label>
                  <input
                    id="maxPartySize"
                    type="number"
                    min={1}
                    max={100}
                    className={inputClass}
                    value={maxPartySize}
                    onChange={(ev) => setMaxPartySize(ev.target.value)}
                  />
                </div>
              </div>
            )}
          </div>
          <div>
            <label htmlFor="timeZone" className={labelClass}>
              {e.timeZone}
            </label>
            <select
              id="timeZone"
              className={inputClass}
              value={timeZone}
              onChange={(ev) => setTimeZone(ev.target.value)}
            >
              <option value="">{e.timeZoneNone}</option>
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </div>
          <div>
            <h2 className="text-sm font-semibold">{e.messageTitle}</h2>
            <p className="mt-1 text-xs text-stone-500">{e.messageHint}</p>
            {(["en", "ar"] as const).map((l) => {
              const value = l === "en" ? messageEn : messageAr;
              const check = value.trim() ? checkMessageTemplate(value) : "ok";
              return (
                <div key={l} className="mt-3">
                  <label htmlFor={`message-${l}`} className={labelClass}>
                    {l === "en" ? e.messageEn : e.messageAr}
                  </label>
                  <textarea
                    id={`message-${l}`}
                    rows={3}
                    maxLength={MESSAGE_MAX}
                    dir={l === "ar" ? "rtl" : "ltr"}
                    placeholder={DEFAULT_TEMPLATES[l]}
                    className={inputClass}
                    value={value}
                    onChange={(ev) => (l === "en" ? setMessageEn : setMessageAr)(ev.target.value)}
                  />
                  {check !== "ok" && (
                    <p className="mt-1 text-xs text-red-600">{e.errInvalidMessage}</p>
                  )}
                  <p className="mt-1 text-xs text-stone-500">
                    {e.messagePreview}:{" "}
                    <span dir={l === "ar" ? "rtl" : "ltr"}>
                      {shareMessage(l, {
                        guestName: "Sara Example",
                        eventTitle: title,
                        link: "https://example.com/g/ABC123",
                        template: check === "ok" ? value : null,
                      })}
                    </span>
                  </p>
                </div>
              );
            })}
          </div>
          {status === "published" && (
            <div className="rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm">
              <p className="font-medium text-brand-900">{e.live}</p>
              <div className="mt-1 flex items-center gap-2">
                <code dir="ltr" className="min-w-0 flex-1 truncate text-brand-800">{publicUrl}</code>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(publicUrl);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                  className={`${buttonSecondary} ${buttonSmall}`}
                >
                  {copied ? e.copied : e.copy}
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
                label={field.label[labelLocale] ?? field.label.en}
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
      <button
        type="button"
        onClick={() => setPreviewOpen(true)}
        className={`${buttonPrimary} fixed bottom-4 end-4 z-30 shadow-lg lg:hidden`}
      >
        {e.showPreview}
      </button>
      <section
        aria-label={e.preview}
        className={
          previewOpen
            ? "fixed inset-0 z-50 flex flex-col bg-stone-100 p-3 lg:static lg:block lg:bg-transparent lg:p-0"
            : "hidden min-w-0 lg:block"
        }
      >
        <div className="mb-2 flex items-center justify-between lg:hidden">
          <h2 className="text-sm font-semibold text-stone-700">{e.preview}</h2>
          <button
            type="button"
            onClick={() => setPreviewOpen(false)}
            className={`${buttonSecondary} ${buttonSmall}`}
          >
            {e.closePreview}
          </button>
        </div>
        <div className="min-h-0 flex-1 lg:sticky lg:top-6 lg:flex-none">
          <div className="mx-auto h-full w-full max-w-[390px] rounded-[2rem] border-8 border-neutral-900 bg-white shadow-xl lg:h-auto">
            <iframe
              key={previewVersion}
              title={e.previewFrame}
              src={`/preview/${eventId}?v=${previewVersion}`}
              className="h-full min-h-[500px] w-full rounded-[1.6rem] lg:h-[700px]"
            />
          </div>
        </div>
      </section>
    </main>
  );
}
