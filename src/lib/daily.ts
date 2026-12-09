import type { DailyOpen } from "@/server/open-tracking";

/**
 * Fills a daily series oldest-to-newest with zeros for missing days, for
 * the last `days` UTC days ending today.
 */
export function fillDays(rows: DailyOpen[], days: number): DailyOpen[] {
  const byDay = new Map(rows.map((r) => [r.day, r.count]));
  const out: DailyOpen[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    const day = d.toISOString().slice(0, 10);
    out.push({ day, count: byDay.get(day) ?? 0 });
  }
  return out;
}
