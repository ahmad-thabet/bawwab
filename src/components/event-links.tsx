import type { Locale } from "@/i18n";

const labels = {
  en: { calendar: "Add to calendar", maps: "Open in Maps", ics: "Download .ics" },
  ar: { calendar: "أضف إلى التقويم", maps: "افتح في الخرائط", ics: "تنزيل ملف التقويم" },
} as const;

function CalendarIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}

function MapPinIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

const linkClass =
  "inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 shadow-sm transition-colors hover:border-brand-400 hover:text-brand-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

export function IcsDownloadLink({ url, locale }: { url: string; locale: Locale }) {
  return (
    <a href={url} download className={linkClass}>
      <CalendarIcon />
      <span>{labels[locale].ics}{locale === "ar" && <> <bdi dir="ltr">(.ics)</bdi></>}</span>
    </a>
  );
}

/**
 * Calendar and map links shown under an invitation (plan v0.3.0). Rendered
 * by the public pages, driven by the template's date/time/location fields.
 * Inline SVG icons: emoji glyphs render as empty boxes on some devices.
 */
export function EventLinks({
  calendarUrl,
  mapsUrl,
  locale,
  icsUrl,
  whenLabel,
}: {
  calendarUrl: string | null;
  mapsUrl: string | null;
  locale: Locale;
  /** Same-origin path of the .ics download, when the event has a date. */
  icsUrl?: string | null;
  /** Event time with its time zone name, e.g. "18:30 - Eastern European Time". */
  whenLabel?: string | null;
}) {
  if (!calendarUrl && !mapsUrl && !icsUrl) return null;
  const t = labels[locale];
  return (
    <div
      dir={locale === "ar" ? "rtl" : "ltr"}
      className="flex flex-wrap items-center justify-center gap-3 bg-white/80 p-4 text-sm"
    >
      {calendarUrl && (
        <a href={calendarUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
          <CalendarIcon />
          {t.calendar}
        </a>
      )}
      {icsUrl && <IcsDownloadLink url={icsUrl} locale={locale} />}
      {whenLabel && <p className="w-full text-center text-xs text-stone-500">{whenLabel}</p>}
      {mapsUrl && (
        <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
          <MapPinIcon />
          {t.maps}
        </a>
      )}
    </div>
  );
}
