/** Time zone and iCalendar helpers for invitation pages (plan v0.8.0). */

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Offset in ms of `tz` from UTC at the given instant. */
function offsetMs(instant: number, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/** The UTC instant at which a wall-clock date and time happens in `tz`. */
export function zonedToUtc(date: string, time: string, tz: string): Date {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  let utc = wall - offsetMs(wall, tz);
  utc = wall - offsetMs(utc, tz); // second pass settles DST edges
  return new Date(utc);
}

function icsUtc(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsEscape(v: string): string {
  return v.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Folds lines longer than 75 octets as RFC 5545 requires. */
function fold(line: string): string {
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const character of line) {
    const size = Buffer.byteLength(character);
    if (bytes + size > 75) {
      out.push(current);
      current = " ";
      bytes = 1;
    }
    current += character;
    bytes += size;
  }
  out.push(current);
  return out.join("\r\n");
}

export type IcsInput = {
  uid: string;
  title: string;
  date: string; // yyyy-mm-dd
  time?: string | null; // HH:MM
  venue?: string | null;
  timeZone?: string | null;
  now?: Date;
};

/**
 * Builds a one-event calendar file. With a time zone and a time, the start
 * is written in UTC so Apple Calendar and Outlook agree without a
 * VTIMEZONE block; without a zone the time is floating local time; without
 * a time the event is all-day. Default length is 3 hours, like the Google link.
 */
export function buildIcs(input: IcsInput): string {
  const stamp = icsUtc(input.now ?? new Date());
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Bawwab//Invitation//EN", "CALSCALE:GREGORIAN", "BEGIN:VEVENT"];
  lines.push(`UID:${input.uid}`, `DTSTAMP:${stamp}`);
  const ymd = input.date.replaceAll("-", "");
  if (input.time) {
    if (input.timeZone) {
      const start = zonedToUtc(input.date, input.time, input.timeZone);
      const end = new Date(start.getTime() + 3 * 3600_000);
      lines.push(`DTSTART:${icsUtc(start)}`, `DTEND:${icsUtc(end)}`);
    } else {
      const start = new Date(`${input.date}T${input.time}:00Z`);
      const end = new Date(start.getTime() + 3 * 3600_000);
      const local = (d: Date) => icsUtc(d).replace("Z", "");
      lines.push(`DTSTART:${local(start)}`, `DTEND:${local(end)}`);
    }
  } else {
    const next = new Date(`${input.date}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    lines.push(`DTSTART;VALUE=DATE:${ymd}`, `DTEND;VALUE=DATE:${icsUtc(next).slice(0, 8)}`);
  }
  lines.push(`SUMMARY:${icsEscape(input.title)}`);
  if (input.venue) lines.push(`LOCATION:${icsEscape(input.venue)}`);
  lines.push("END:VEVENT", "END:VCALENDAR");
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

/** "18:30 Asia/Hebron time" style label shown next to the event time. */
export function zoneLabel(date: string, time: string | null, tz: string, locale: "en" | "ar"): string {
  const at = zonedToUtc(date, time ?? "12:00", tz);
  const name =
    new Intl.DateTimeFormat(locale, { timeZone: tz, timeZoneName: "long" })
      .formatToParts(at)
      .find((p) => p.type === "timeZoneName")?.value ?? tz;
  return time ? `${time} - ${name}` : name;
}
