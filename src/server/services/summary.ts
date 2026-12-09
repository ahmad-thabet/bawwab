import { and, eq, isNull, sql } from "drizzle-orm";

import { getDb, schema } from "../db";
import { getEvent } from "./events";

export type SummaryCounts = {
  invited: number;
  opened: number;
  answered: number;
  yes: number;
  no: number;
  noReply: number;
  /** Seats promised by "yes" answers. */
  headcount: number;
  sent: number;
};

export type EventSummary = SummaryCounts & {
  byGroup: ({ group: string | null } & SummaryCounts)[];
};

/**
 * Per-event summary in one grouped query (guests left join their RSVP),
 * so the cost does not grow with the number of guests. Revoked guests are
 * left out of every number.
 */
export async function getEventSummary(
  eventId: string,
  ownerId: string,
): Promise<EventSummary | null> {
  if (!(await getEvent(eventId, ownerId))) return null;
  const rows = await getDb()
    .select({
      group: schema.guest.group,
      invited: sql<number>`count(*)::int`,
      opened: sql<number>`count(*) filter (where ${schema.guest.openCount} > 0)::int`,
      sent: sql<number>`count(*) filter (where ${schema.guest.sentAt} is not null)::int`,
      yes: sql<number>`count(*) filter (where ${schema.rsvpResponse.status} = 'yes')::int`,
      no: sql<number>`count(*) filter (where ${schema.rsvpResponse.status} = 'no')::int`,
      headcount: sql<number>`coalesce(sum(${schema.rsvpResponse.partySize}) filter (where ${schema.rsvpResponse.status} = 'yes'), 0)::int`,
    })
    .from(schema.guest)
    .leftJoin(schema.rsvpResponse, eq(schema.rsvpResponse.guestId, schema.guest.id))
    .where(and(eq(schema.guest.eventId, eventId), isNull(schema.guest.revokedAt)))
    .groupBy(schema.guest.group)
    .orderBy(schema.guest.group);

  const withDerived = (r: (typeof rows)[number]): SummaryCounts => ({
    invited: r.invited,
    opened: r.opened,
    sent: r.sent,
    yes: r.yes,
    no: r.no,
    headcount: r.headcount,
    answered: r.yes + r.no,
    noReply: r.invited - r.yes - r.no,
  });
  const byGroup = rows.map((r) => ({ group: r.group, ...withDerived(r) }));
  const total = byGroup.reduce<SummaryCounts>(
    (acc, r) => ({
      invited: acc.invited + r.invited,
      opened: acc.opened + r.opened,
      sent: acc.sent + r.sent,
      yes: acc.yes + r.yes,
      no: acc.no + r.no,
      headcount: acc.headcount + r.headcount,
      answered: acc.answered + r.answered,
      noReply: acc.noReply + r.noReply,
    }),
    { invited: 0, opened: 0, sent: 0, yes: 0, no: 0, headcount: 0, answered: 0, noReply: 0 },
  );
  return { ...total, byGroup };
}
