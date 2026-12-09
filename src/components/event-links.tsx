import type { Locale } from "@/i18n";

const labels = {
  en: { calendar: "Add to calendar", maps: "Open in Maps" },
  ar: { calendar: "أضف إلى التقويم", maps: "افتح في الخرائط" },
} as const;

/**
 * Calendar and map links shown under an invitation (plan v0.3.0). Rendered
 * by the public pages, driven by the template's date/time/location fields.
 */
export function EventLinks({
  calendarUrl,
  mapsUrl,
  locale,
}: {
  calendarUrl: string | null;
  mapsUrl: string | null;
  locale: Locale;
}) {
  if (!calendarUrl && !mapsUrl) return null;
  const t = labels[locale];
  return (
    <div
      dir={locale === "ar" ? "rtl" : "ltr"}
      className="flex flex-wrap items-center justify-center gap-3 bg-white/80 p-4 text-sm"
    >
      {calendarUrl && (
        <a
          href={calendarUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-md border border-neutral-300 px-3 py-1.5"
        >
          📅 {t.calendar}
        </a>
      )}
      {mapsUrl && (
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-md border border-neutral-300 px-3 py-1.5"
        >
          📍 {t.maps}
        </a>
      )}
    </div>
  );
}
