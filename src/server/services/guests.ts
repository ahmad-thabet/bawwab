import { randomUUID } from "node:crypto";

import { and, asc, eq, isNull } from "drizzle-orm";

import { getDb, schema } from "../db";
import { newGuestCode } from "../guest-code";
import type { GuestRow } from "../csv";
import { getEvent } from "./events";

export type Guest = typeof schema.guest.$inferSelect;

export type GuestResult =
  | { ok: true; guest?: Guest; guests?: Guest[]; count?: number }
  | { ok: false; error: "event_not_found" | "guest_not_found" };

async function ownedEvent(eventId: string, ownerId: string) {
  return getEvent(eventId, ownerId);
}

export async function listGuests(
  eventId: string,
  ownerId: string,
): Promise<Guest[] | null> {
  if (!(await ownedEvent(eventId, ownerId))) return null;
  return getDb()
    .select()
    .from(schema.guest)
    .where(eq(schema.guest.eventId, eventId))
    .orderBy(asc(schema.guest.name));
}

export async function addGuest(
  eventId: string,
  ownerId: string,
  input: GuestRow,
): Promise<GuestResult> {
  if (!(await ownedEvent(eventId, ownerId))) {
    return { ok: false, error: "event_not_found" };
  }
  const rows = await getDb()
    .insert(schema.guest)
    .values({
      id: randomUUID(),
      eventId,
      name: input.name,
      group: input.group,
      notes: input.notes,
      code: newGuestCode(),
    })
    .returning();
  return { ok: true, guest: rows[0] };
}

export async function addGuests(
  eventId: string,
  ownerId: string,
  inputs: GuestRow[],
): Promise<GuestResult> {
  if (!(await ownedEvent(eventId, ownerId))) {
    return { ok: false, error: "event_not_found" };
  }
  if (inputs.length === 0) return { ok: true, guests: [], count: 0 };
  const rows = await getDb()
    .insert(schema.guest)
    .values(
      inputs.map((input) => ({
        id: randomUUID(),
        eventId,
        name: input.name,
        group: input.group,
        notes: input.notes,
        code: newGuestCode(),
      })),
    )
    .returning();
  return { ok: true, guests: rows, count: rows.length };
}

async function ownedGuest(
  guestId: string,
  eventId: string,
  ownerId: string,
): Promise<Guest | null> {
  if (!(await ownedEvent(eventId, ownerId))) return null;
  const rows = await getDb()
    .select()
    .from(schema.guest)
    .where(and(eq(schema.guest.id, guestId), eq(schema.guest.eventId, eventId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function updateGuest(
  guestId: string,
  eventId: string,
  ownerId: string,
  input: GuestRow,
): Promise<GuestResult> {
  if (!(await ownedGuest(guestId, eventId, ownerId))) {
    return { ok: false, error: "guest_not_found" };
  }
  const rows = await getDb()
    .update(schema.guest)
    .set({ name: input.name, group: input.group, notes: input.notes })
    .where(eq(schema.guest.id, guestId))
    .returning();
  return { ok: true, guest: rows[0] };
}

export async function deleteGuest(
  guestId: string,
  eventId: string,
  ownerId: string,
): Promise<boolean> {
  if (!(await ownedGuest(guestId, eventId, ownerId))) return false;
  await getDb().delete(schema.guest).where(eq(schema.guest.id, guestId));
  return true;
}

/** Revoke: the personal link stops working (plan section 6). */
export async function revokeGuest(
  guestId: string,
  eventId: string,
  ownerId: string,
): Promise<GuestResult> {
  if (!(await ownedGuest(guestId, eventId, ownerId))) {
    return { ok: false, error: "guest_not_found" };
  }
  const rows = await getDb()
    .update(schema.guest)
    .set({ revokedAt: new Date() })
    .where(eq(schema.guest.id, guestId))
    .returning();
  return { ok: true, guest: rows[0] };
}

export async function unrevokeGuest(
  guestId: string,
  eventId: string,
  ownerId: string,
): Promise<GuestResult> {
  if (!(await ownedGuest(guestId, eventId, ownerId))) {
    return { ok: false, error: "guest_not_found" };
  }
  const rows = await getDb()
    .update(schema.guest)
    .set({ revokedAt: null })
    .where(eq(schema.guest.id, guestId))
    .returning();
  return { ok: true, guest: rows[0] };
}

/** Regenerate: new code, old code invalidated (plan section 6). */
export async function regenerateGuestCode(
  guestId: string,
  eventId: string,
  ownerId: string,
): Promise<GuestResult> {
  if (!(await ownedGuest(guestId, eventId, ownerId))) {
    return { ok: false, error: "guest_not_found" };
  }
  const rows = await getDb()
    .update(schema.guest)
    .set({ code: newGuestCode() })
    .where(eq(schema.guest.id, guestId))
    .returning();
  return { ok: true, guest: rows[0] };
}

export type ResolvedGuest = {
  guest: Guest;
  event: typeof schema.event.$inferSelect;
};

/**
 * Public resolution for /g/{code}: invalid, revoked and unpublished are
 * indistinguishable (uniform not-available page, plan section 6).
 */
export async function resolveGuestCode(
  code: string,
): Promise<ResolvedGuest | null> {
  const rows = await getDb()
    .select({ guest: schema.guest, event: schema.event })
    .from(schema.guest)
    .innerJoin(schema.event, eq(schema.guest.eventId, schema.event.id))
    .where(eq(schema.guest.code, code))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  if (row.guest.revokedAt || row.event.status !== "published") return null;
  return row;
}

/** Counts for the opened/not-opened view. */
export async function guestStats(eventId: string, ownerId: string) {
  if (!(await ownedEvent(eventId, ownerId))) return null;
  const guests = await getDb()
    .select()
    .from(schema.guest)
    .where(and(eq(schema.guest.eventId, eventId), isNull(schema.guest.revokedAt)));
  return {
    total: guests.length,
    opened: guests.filter((g) => g.openCount > 0).length,
  };
}
