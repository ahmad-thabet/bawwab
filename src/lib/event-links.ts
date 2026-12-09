import type { EventContent, TemplateManifest } from "@/templates/types";

/**
 * Calendar and map links for invitation pages (plan v0.3.0), driven by the
 * template's optional fields: the first date field supplies the calendar
 * date, the first time field the start time, the first location field the
 * venue for both links. A template without a date field gets no calendar
 * link; without a location field, no map link.
 */

function firstFieldValue(
  manifest: TemplateManifest,
  content: EventContent,
  type: "date" | "time" | "location",
): string | null {
  const field = manifest.fields.find((f) => f.type === type);
  if (!field) return null;
  const value = content[field.id]?.trim();
  return value || null;
}

/** Date, time and venue of an event, from the template's first such fields. */
export function eventWhen(manifest: TemplateManifest, content: EventContent) {
  return {
    date: firstFieldValue(manifest, content, "date"),
    time: firstFieldValue(manifest, content, "time"),
    venue: firstFieldValue(manifest, content, "location"),
  };
}

export type EventLinkInfo = {
  /** Google Calendar URL, or null when the template has no date value. */
  calendarUrl: string | null;
  /** Google Maps URL, or null when the template has no location value. */
  mapsUrl: string | null;
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** YYYYMMDDTHHMMSS in floating local time (no timezone conversion). */
function toGCalDateTime(date: string, time: string): string {
  return `${date.replaceAll("-", "")}T${time.replace(":", "")}00`;
}

function toGCalDate(date: Date): string {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}

export function eventLinks(
  manifest: TemplateManifest,
  content: EventContent,
  eventTitle: string,
  timeZone?: string | null,
): EventLinkInfo {
  const date = firstFieldValue(manifest, content, "date");
  const time = firstFieldValue(manifest, content, "time");
  const venue = firstFieldValue(manifest, content, "location");

  let calendarUrl: string | null = null;
  if (date) {
    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: eventTitle,
    });
    if (time) {
      // Floating local time; default duration 3 hours.
      const [h, m] = time.split(":").map(Number);
      const endH = (h + 3) % 24;
      const endDayOffset = h + 3 >= 24 ? 1 : 0;
      let endDate = date;
      if (endDayOffset) {
        const d = new Date(`${date}T00:00:00`);
        d.setDate(d.getDate() + 1);
        endDate = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      }
      params.set(
        "dates",
        `${toGCalDateTime(date, time)}/${toGCalDateTime(endDate, `${pad(endH)}:${pad(m)}`)}`,
      );
    } else {
      // All-day event: end is the next day, exclusive.
      const d = new Date(`${date}T00:00:00`);
      const next = new Date(d);
      next.setDate(d.getDate() + 1);
      params.set("dates", `${toGCalDate(d)}/${toGCalDate(next)}`);
    }
    if (venue) params.set("location", venue);
    // ctz makes Google read the floating times in the event's own zone.
    if (timeZone && time) params.set("ctz", timeZone);
    calendarUrl = `https://calendar.google.com/calendar/render?${params.toString()}`;
  }

  const mapsUrl = venue
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue)}`
    : null;

  return { calendarUrl, mapsUrl };
}
