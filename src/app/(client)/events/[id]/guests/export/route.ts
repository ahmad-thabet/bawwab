import { notFound } from "next/navigation";

import { requestAppUrl } from "@/server/app-url";
import { escapeCsvCell } from "@/server/csv";
import { requireUser } from "@/server/guards";
import { getEvent } from "@/server/services/events";
import { listGuests } from "@/server/services/guests";
import { listRsvps } from "@/server/services/rsvp";

/** Downloads name,link (+ RSVP when enabled). Notes stay in the app. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser();
  const { id } = await params;
  const event = await getEvent(id, user.id);
  if (!event) notFound();
  const groupFilter = new URL(request.url).searchParams.get("group");
  const guests = ((await listGuests(id, user.id)) ?? []).filter(
    (g) => groupFilter == null || g.group === groupFilter,
  );
  const appUrl = await requestAppUrl();
  const rsvpByGuest = new Map(
    event.rsvpEnabled
      ? (((await listRsvps(id, user.id)) ?? []).map((r) => [r.guest.id, r.rsvp]))
      : [],
  );
  const header = event.rsvpEnabled
    ? "name,link,rsvp_status,rsvp_party_size"
    : "name,link";
  const body = [
    header,
    ...guests.map((g) => {
      const rsvp = rsvpByGuest.get(g.id);
      const base = `${escapeCsvCell(g.name)},${appUrl}/g/${g.code}`;
      return event.rsvpEnabled
        ? `${base},${rsvp?.status ?? ""},${rsvp?.partySize ?? ""}`
        : base;
    }),
  ].join("\n");
  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="guests-${event.slug}.csv"`,
    },
  });
}
