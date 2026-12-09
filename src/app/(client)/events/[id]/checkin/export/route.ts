import { notFound } from "next/navigation";

import { escapeCsvCell } from "@/server/csv";
import { requireUser } from "@/server/guards";
import { checkinReport } from "@/server/services/checkin";

/** Check-in report as CSV. Every text cell goes through the formula-safe escaper. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const report = await checkinReport(id, user.id);
  if (!report) notFound();
  const lines = ["group,invited,expected,checked_in,arrived"];
  for (const g of report.groups) {
    lines.push([escapeCsvCell(g.group ?? ""), g.invited, g.expected, g.checkedIn, g.arrived].join(","));
  }
  const t = report.total;
  lines.push([escapeCsvCell("Total"), t.invited, t.expected, t.checkedIn, t.arrived].join(","));
  return new Response(`${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="checkin-report.csv"',
      "Cache-Control": "no-store",
    },
  });
}
