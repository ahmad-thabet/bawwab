import { notFound } from "next/navigation";

import { requireUser } from "@/server/guards";
import { getEvent } from "@/server/services/events";
import { listGuests } from "@/server/services/guests";

/** Downloads name,link rows. Links only - notes stay in the app. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser();
  const { id } = await params;
  const event = await getEvent(id, user.id);
  if (!event) notFound();
  const guests = (await listGuests(id, user.id)) ?? [];
  const appUrl = process.env.APP_URL ?? "";
  const escape = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const body = [
    "name,link",
    ...guests.map((g) => `${escape(g.name)},${appUrl}/g/${g.code}`),
  ].join("\n");
  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="guests-${event.slug}.csv"`,
    },
  });
}
