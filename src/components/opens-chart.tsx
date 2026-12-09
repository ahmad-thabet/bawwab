import { plural } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { fillDays } from "@/lib/daily";
import type { DailyOpen } from "@/server/open-tracking";

/**
 * Simple CSS bar chart of daily invitation opens (plan v0.3.0). Aggregate
 * counts only - no per-visitor data exists to show.
 */
export async function OpensChart({ rows, days = 30 }: { rows: DailyOpen[]; days?: number }) {
  const { t, locale } = await getT();
  const series = fillDays(rows, days);
  const max = Math.max(1, ...series.map((r) => r.count));
  const total = series.reduce((sum, r) => sum + r.count, 0);
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
      <div className="flex items-baseline justify-between">
        <h2 className="font-semibold">{t.app.opens.title}</h2>
        <p className="text-sm text-stone-500">
          {plural(t.app.opens.total, total, locale, { days })}
        </p>
      </div>
      <div className="mt-3 flex h-24 items-end gap-0.5">
        {series.map((r) => (
          <div
            key={r.day}
            title={`${r.day}: ${r.count}`}
            className="min-w-1 flex-1 rounded-t bg-brand-500"
            style={{ height: `${(r.count / max) * 100}%` }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-stone-400">
        <span>{series[0]?.day.slice(5)}</span>
        <span>{series[series.length - 1]?.day.slice(5)}</span>
      </div>
    </section>
  );
}
