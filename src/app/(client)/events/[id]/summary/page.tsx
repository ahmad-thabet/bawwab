import Link from "next/link";
import { notFound } from "next/navigation";

import { OpensChart } from "@/components/opens-chart";
import { cardClass, PageHeader } from "@/components/ui";
import { fmt, formatNumber } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { requireUser } from "@/server/guards";
import { getDailyOpens } from "@/server/open-tracking";
import { getEvent } from "@/server/services/events";
import { getEventSummary, type SummaryCounts } from "@/server/services/summary";

export const dynamic = "force-dynamic";

export default async function SummaryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const event = await getEvent(id, user.id);
  if (!event) notFound();
  const { t, locale } = await getT();
  const s = t.app.summary;
  const [summary, dailyOpens] = await Promise.all([
    getEventSummary(id, user.id),
    getDailyOpens(id),
  ]);
  if (!summary) notFound();
  const n = (v: number) => formatNumber(v, locale);
  const tiles: [string, number][] = [
    [s.invited, summary.invited],
    [s.sent, summary.sent],
    [s.opened, summary.opened],
    [s.answered, summary.answered],
    [s.yes, summary.yes],
    [s.no, summary.no],
    [s.noReply, summary.noReply],
    [s.headcount, summary.headcount],
  ];
  const cols: [string, keyof SummaryCounts][] = [
    [s.invited, "invited"],
    [s.opened, "opened"],
    [s.yes, "yes"],
    [s.no, "no"],
    [s.noReply, "noReply"],
    [s.headcount, "headcount"],
  ];
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <p className="text-sm">
        <Link href={`/events/${id}`} className="text-stone-500 transition hover:text-brand-700">
          {locale === "ar" ? "→" : "←"} {s.back}
        </Link>
      </p>
      <div className="mt-2">
        <PageHeader title={fmt(s.title, { event: event.title })} />
      </div>
      {summary.invited === 0 ? (
        <p className="mt-6 text-stone-500">{s.empty}</p>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {tiles.map(([label, value]) => (
              <div key={label} className={cardClass}>
                <p className="font-display text-3xl font-bold text-brand-800">{n(value)}</p>
                <p className="text-sm text-stone-600">{label}</p>
              </div>
            ))}
          </div>
          <h2 className="mt-8 font-semibold">{s.byGroup}</h2>
          <div className="mt-2 overflow-x-auto rounded-xl border border-stone-200 bg-white">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500">
                  <th className="p-2 text-start font-medium" />
                  {cols.map(([label]) => (
                    <th key={label} className="p-2 text-end font-medium">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {summary.byGroup.map((row) => (
                  <tr key={row.group ?? "-"} className="border-b border-stone-100">
                    <td className="p-2 font-medium">{row.group ?? s.ungrouped}</td>
                    {cols.map(([label, key]) => (
                      <td key={label} className="p-2 text-end">{n(row[key])}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <div className="mt-8">
        <OpensChart rows={dailyOpens} />
      </div>
    </main>
  );
}
