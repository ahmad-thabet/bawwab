import { createHash, randomBytes, randomUUID } from "node:crypto";

import { and, eq, ilike, isNull } from "drizzle-orm";

import { getDb, schema } from "../db";
import { consumeRateLimit } from "../rate-limit";
import { logAudit } from "./admin";
import { getEvent } from "./events";

const DAY = 86_400_000;

export function hashDoorToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** First day after the event date, or 14 days from now when it has none. */
function expiryFor(content: string, now: Date): Date {
  try {
    const parsed = JSON.parse(content) as Record<string, unknown>;
    const date = typeof parsed.date === "string" ? parsed.date : null;
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const end = new Date(`${date}T00:00:00Z`).getTime() + 2 * DAY;
      if (end > now.getTime()) return new Date(end);
    }
  } catch {
    // fall through
  }
  return new Date(now.getTime() + 14 * DAY);
}

/** Creates a new door link; any earlier one stops working. Returns the raw token once. */
export async function createDoorLink(eventId: string, ownerId: string, now = new Date()) {
  const event = await getEvent(eventId, ownerId);
  if (!event) return null;
  const db = getDb();
  await db
    .update(schema.doorLink)
    .set({ revokedAt: now })
    .where(and(eq(schema.doorLink.eventId, eventId), isNull(schema.doorLink.revokedAt)));
  const token = randomBytes(32).toString("base64url");
  const expiresAt = expiryFor(event.content, now);
  await db.insert(schema.doorLink).values({ id: randomUUID(), eventId, tokenHash: hashDoorToken(token), expiresAt });
  await logAudit(ownerId, "door.create", eventId);
  return { token, expiresAt };
}

export async function revokeDoorLink(eventId: string, ownerId: string, now = new Date()): Promise<boolean> {
  if (!(await getEvent(eventId, ownerId))) return false;
  await getDb()
    .update(schema.doorLink)
    .set({ revokedAt: now })
    .where(and(eq(schema.doorLink.eventId, eventId), isNull(schema.doorLink.revokedAt)));
  await logAudit(ownerId, "door.revoke", eventId);
  return true;
}

export async function doorLinkStatus(eventId: string, ownerId: string, now = new Date()) {
  if (!(await getEvent(eventId, ownerId))) return null;
  const rows = await getDb()
    .select()
    .from(schema.doorLink)
    .where(and(eq(schema.doorLink.eventId, eventId), isNull(schema.doorLink.revokedAt)));
  const active = rows.find((r) => r.expiresAt > now);
  return active ? { active: true as const, expiresAt: active.expiresAt } : { active: false as const };
}

export type DoorEvent = { id: string; title: string; maxPartySize: number | null; expiresAt: Date };

/** The event a valid, unrevoked, unexpired token opens, or null. */
export async function resolveDoor(token: string, now = new Date()): Promise<DoorEvent | null> {
  if (!token || token.length > 100) return null;
  const rows = await getDb()
    .select({ link: schema.doorLink, event: schema.event })
    .from(schema.doorLink)
    .innerJoin(schema.event, eq(schema.doorLink.eventId, schema.event.id))
    .where(eq(schema.doorLink.tokenHash, hashDoorToken(token)))
    .limit(1);
  const row = rows[0];
  if (!row || row.link.revokedAt || row.link.expiresAt <= now) return null;
  return { id: row.event.id, title: row.event.title, maxPartySize: row.event.maxPartySize, expiresAt: row.link.expiresAt };
}

export type DoorGuest = { code: string; name: string; group: string | null; expected: number };

export type DoorResult =
  | { kind: "ok"; guest: DoorGuest }
  | { kind: "duplicate"; guest: DoorGuest; at: Date; arrived: number }
  | { kind: "checked_in"; guest: DoorGuest; at: Date; arrived: number }
  | { kind: "revoked" | "wrong_event" | "invalid" | "link_invalid" | "rate_limited" };

type Row = { guest: typeof schema.guest.$inferSelect; rsvp: typeof schema.rsvpResponse.$inferSelect | null; checkin: typeof schema.checkin.$inferSelect | null };

function expectedOf(event: DoorEvent, row: Row): number {
  if (row.rsvp?.status === "yes") return row.rsvp.partySize;
  return row.guest.maxParty ?? event.maxPartySize ?? 1;
}

function toGuest(event: DoorEvent, row: Row): DoorGuest {
  return { code: row.guest.code, name: row.guest.name, group: row.guest.group, expected: expectedOf(event, row) };
}

async function gate(token: string): Promise<{ event: DoorEvent } | { error: "link_invalid" | "rate_limited" }> {
  const limited = await consumeRateLimit(`door:${hashDoorToken(token)}`, 60, 120);
  if (!limited.allowed) return { error: "rate_limited" };
  const event = await resolveDoor(token);
  return event ? { event } : { error: "link_invalid" };
}

async function findByCode(code: string): Promise<Row | null> {
  const rows = await getDb()
    .select({ guest: schema.guest, rsvp: schema.rsvpResponse, checkin: schema.checkin })
    .from(schema.guest)
    .leftJoin(schema.rsvpResponse, eq(schema.rsvpResponse.guestId, schema.guest.id))
    .leftJoin(schema.checkin, eq(schema.checkin.guestId, schema.guest.id))
    .where(eq(schema.guest.code, code.trim()))
    .limit(1);
  return rows[0] ?? null;
}

/** Looks a code up without recording anything. */
export async function doorLookup(token: string, code: string): Promise<DoorResult> {
  const g = await gate(token);
  if ("error" in g) return { kind: g.error };
  const row = code.length > 0 && code.length <= 64 ? await findByCode(code) : null;
  if (!row) return { kind: "invalid" };
  if (row.guest.eventId !== g.event.id) return { kind: "wrong_event" };
  if (row.guest.revokedAt) return { kind: "revoked" };
  if (row.checkin) {
    return { kind: "duplicate", guest: toGuest(g.event, row), at: row.checkin.checkedInAt, arrived: row.checkin.arrived };
  }
  return { kind: "ok", guest: toGuest(g.event, row) };
}

/**
 * Keep one check-in per guest. Replays keep the original arrival count;
 * the earliest valid offline scan may correct the recorded time.
 */
export async function doorCheckIn(token: string, code: string, arrived?: number, at?: Date): Promise<DoorResult> {
  const g = await gate(token);
  if ("error" in g) return { kind: g.error };
  const { event } = g;
  if (!code.trim() || code.length > 64) return { kind: "invalid" };
  return getDb().transaction(async (tx) => {
    const [link] = await tx.select().from(schema.doorLink)
      .where(eq(schema.doorLink.tokenHash, hashDoorToken(token))).for("share");
    const now = new Date();
    if (!link || link.revokedAt || link.expiresAt <= now) return { kind: "link_invalid" };
    const [row] = await tx.select({ guest: schema.guest, rsvp: schema.rsvpResponse })
      .from(schema.guest)
      .leftJoin(schema.rsvpResponse, eq(schema.rsvpResponse.guestId, schema.guest.id))
      .where(eq(schema.guest.code, code.trim())).for("update", { of: schema.guest });
    if (!row) return { kind: "invalid" };
    if (row.guest.eventId !== event.id) return { kind: "wrong_event" };
    if (row.guest.revokedAt) return { kind: "revoked" };
    const guest = toGuest(event, { ...row, checkin: null });
    const when = at && at <= now && at.getTime() > now.getTime() - 3 * DAY ? at : now;
    const [prior] = await tx.select().from(schema.checkin).where(eq(schema.checkin.guestId, row.guest.id));
    if (prior) {
      const earliest = when < prior.checkedInAt ? when : prior.checkedInAt;
      if (earliest !== prior.checkedInAt) {
        await tx.update(schema.checkin).set({ checkedInAt: earliest }).where(eq(schema.checkin.id, prior.id));
      }
      return { kind: "duplicate", guest, at: earliest, arrived: prior.arrived };
    }
    const count = Math.min(100, Math.max(1, Number.isFinite(arrived) ? Math.floor(arrived!) : guest.expected));
    await tx.insert(schema.checkin).values({ id: randomUUID(), guestId: row.guest.id, eventId: event.id, arrived: count, checkedInAt: when });
    return { kind: "checked_in", guest, at: when, arrived: count };
  });
}

/** Name search inside door mode only: at least 2 characters, at most 8 results. */
export async function doorSearch(token: string, query: string): Promise<DoorGuest[] | { error: "link_invalid" | "rate_limited" }> {
  const g = await gate(token);
  if ("error" in g) return g;
  const q = query.trim().replace(/[%_\\]/g, "");
  if (q.length < 2 || q.length > 60) return [];
  const rows = await getDb()
    .select({ guest: schema.guest, rsvp: schema.rsvpResponse, checkin: schema.checkin })
    .from(schema.guest)
    .leftJoin(schema.rsvpResponse, eq(schema.rsvpResponse.guestId, schema.guest.id))
    .leftJoin(schema.checkin, eq(schema.checkin.guestId, schema.guest.id))
    .where(and(eq(schema.guest.eventId, g.event.id), isNull(schema.guest.revokedAt), ilike(schema.guest.name, `%${q}%`)))
    .limit(8);
  return rows.map((r) => toGuest(g.event, r));
}

export type CheckinReportRow = { group: string | null; invited: number; expected: number; checkedIn: number; arrived: number };

/** Arrived versus expected, by group (owner only). */
export async function checkinReport(eventId: string, ownerId: string) {
  const event = await getEvent(eventId, ownerId);
  if (!event) return null;
  const rows = await getDb()
    .select({ guest: schema.guest, rsvp: schema.rsvpResponse, checkin: schema.checkin })
    .from(schema.guest)
    .leftJoin(schema.rsvpResponse, eq(schema.rsvpResponse.guestId, schema.guest.id))
    .leftJoin(schema.checkin, eq(schema.checkin.guestId, schema.guest.id))
    .where(and(eq(schema.guest.eventId, eventId), isNull(schema.guest.revokedAt)));
  const de: DoorEvent = { id: event.id, title: event.title, maxPartySize: event.maxPartySize, expiresAt: new Date(0) };
  const by = new Map<string, CheckinReportRow>();
  for (const r of rows) {
    const key = r.guest.group ?? "";
    const cur = by.get(key) ?? { group: r.guest.group, invited: 0, expected: 0, checkedIn: 0, arrived: 0 };
    cur.invited++;
    cur.expected += expectedOf(de, r);
    if (r.checkin) {
      cur.checkedIn++;
      cur.arrived += r.checkin.arrived;
    }
    by.set(key, cur);
  }
  const groups = [...by.values()].sort((a, b) => (a.group ?? "").localeCompare(b.group ?? ""));
  const total = groups.reduce(
    (t, g) => ({ invited: t.invited + g.invited, expected: t.expected + g.expected, checkedIn: t.checkedIn + g.checkedIn, arrived: t.arrived + g.arrived }),
    { invited: 0, expected: 0, checkedIn: 0, arrived: 0 },
  );
  return { groups, total };
}

export type OfflineGuest = DoorGuest & { checkedIn: { at: string; arrived: number } | null };

/**
 * The full door list for offline use (plan v0.10.0 item 4). Same token and
 * rate-limit gate as every door call; revoked guests are left out.
 */
export async function doorOfflineList(
  token: string,
): Promise<{ guests: OfflineGuest[]; expiresAt: Date } | { error: "link_invalid" | "rate_limited" }> {
  const g = await gate(token);
  if ("error" in g) return g;
  const rows = await getDb()
    .select({ guest: schema.guest, rsvp: schema.rsvpResponse, checkin: schema.checkin })
    .from(schema.guest)
    .leftJoin(schema.rsvpResponse, eq(schema.rsvpResponse.guestId, schema.guest.id))
    .leftJoin(schema.checkin, eq(schema.checkin.guestId, schema.guest.id))
    .where(and(eq(schema.guest.eventId, g.event.id), isNull(schema.guest.revokedAt)))
    .limit(5000);
  return {
    expiresAt: g.event.expiresAt,
    guests: rows.map((r) => ({
      ...toGuest(g.event, r),
      checkedIn: r.checkin ? { at: r.checkin.checkedInAt.toISOString(), arrived: r.checkin.arrived } : null,
    })),
  };
}
