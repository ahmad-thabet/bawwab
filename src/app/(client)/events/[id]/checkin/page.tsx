import Link from "next/link";
import { notFound } from "next/navigation";

import { cardClass, PageHeader } from "@/components/ui";
import { getT } from "@/i18n/server";
import { fmt } from "@/i18n/format";
import { requireUser } from "@/server/guards";
import { checkinReport } from "@/server/services/checkin";
import { getEvent } from "@/server/services/events";

export const dynamic = "force-dynamic";

/** Arrived versus expected, by group (plan v0.10.0 item 5). */
export default async function CheckinReportPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const event = await getEvent(id, user.id);
  if (!event) notFound();
  const report = await checkinReport(id, user.id);
  if (!report) notFound();
  const { t } = await getT();
  const r = t.app.checkinReport;
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <p className="text-sm">
        <Link href={`/events/${id}/guests`} className="text-stone-500 hover:underline">{r.back}</Link>
      </p>
      <PageHeader title={fmt(r.title, { event: event.title })} />
      <section className={`${cardClass} mt-4 overflow-x-auto`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-start text-stone-500">
              <th className="py-1 text-start">{r.group}</th>
              <th className="text-start">{r.invited}</th>
              <th className="text-start">{r.expected}</th>
              <th className="text-start">{r.checkedIn}</th>
              <th className="text-start">{r.arrived}</th>
            </tr>
          </thead>
          <tbody>
            {report.groups.map((g) => (
              <tr key={g.group ?? ""} className="border-t border-stone-100">
                <td className="py-1">{g.group ?? r.noGroup}</td>
                <td>{g.invited}</td>
                <td>{g.expected}</td>
                <td>{g.checkedIn}</td>
                <td>{g.arrived}</td>
              </tr>
            ))}
            <tr className="border-t border-stone-300 font-semibold">
              <td className="py-1">{r.total}</td>
              <td>{report.total.invited}</td>
              <td>{report.total.expected}</td>
              <td>{report.total.checkedIn}</td>
              <td>{report.total.arrived}</td>
            </tr>
          </tbody>
        </table>
      </section>
      <p className="mt-4 text-sm">
        <a className="font-medium text-brand-700 underline" href={`/events/${id}/checkin/export`}>{r.exportCsv}</a>
      </p>
    </main>
  );
}
