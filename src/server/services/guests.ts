import { randomUUID } from "node:crypto";

import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";

import { getDb, schema, type Db } from "../db";
import { newGuestCode } from "../guest-code";
import { normalizePhone, type GuestRow } from "../csv";
import { getEvent } from "./events";
import { assertWithinLimit, getEffectivePackage, hasFeature, withPackageWrite } from "./packages";

export type Guest = typeof schema.guest.$inferSelect;

export type GuestResult =
  | { ok: true; guest?: Guest; guests?: Guest[]; count?: number }
  | {
      ok: false;
      error:
        | "event_not_found"
        | "guest_not_found"
        | "no_subscription"
        | "limit_exceeded"
        | "feature_disabled";
    };

export type GroupResult =
  | { ok: true }
  | { ok: false; error: "event_not_found" | "group_not_found" | "name_required" | "group_exists" };

const MAX_GROUP_NAME = 60;

function cleanGroup(name: string | undefined | null): string | null {
  const v = (name ?? "").trim().slice(0, MAX_GROUP_NAME);
  return v || null;
}

/** Makes sure a group row exists for each name (used by add, import, edit). */
async function ensureGroups(eventId: string, names: (string | undefined | null)[], db: Pick<Db, "insert"> = getDb()) {
  const unique = [...new Set(names.map(cleanGroup).filter((n): n is string => !!n))];
  if (unique.length === 0) return;
  await db
    .insert(schema.guestGroup)
    .values(unique.map((name) => ({ id: randomUUID(), eventId, name })))
    .onConflictDoNothing();
}

async function ownedEvent(eventId: string, ownerId: string, db?: Pick<Db, "select">) {
  return getEvent(eventId, ownerId, db);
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

/** Returns a plausible email address or undefined. */
export function cleanEmail(value: string | null | undefined): string | undefined {
  const v = (value ?? "").trim().toLowerCase();
  return v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : undefined;
}

export async function addGuest(
  eventId: string,
  ownerId: string,
  input: GuestRow,
): Promise<GuestResult> {
  return withPackageWrite(ownerId, async (db): Promise<GuestResult> => {
    if (!(await ownedEvent(eventId, ownerId, db))) {
      return { ok: false, error: "event_not_found" };
    }
    // Package enforcement (plan M8): guest limit (an expired package
    // reports no_subscription), then the personal-links flag.
    const within = await assertWithinLimit(ownerId, "add_guests", 1, eventId, db);
    if (!within.ok) return { ok: false, error: within.error };
    if (!(await hasFeature(ownerId, "personal_links", db))) {
      return { ok: false, error: "feature_disabled" };
    }
    await ensureGroups(eventId, [input.group], db);
    const rows = await db
      .insert(schema.guest)
      .values({
        id: randomUUID(),
        eventId,
        name: input.name,
        group: cleanGroup(input.group),
        notes: input.notes,
        phone: normalizePhone(input.phone),
        email: cleanEmail(input.email),
        remindOptIn: Boolean(input.remindOptIn && cleanEmail(input.email)),
        code: newGuestCode(),
      })
      .returning();
    return { ok: true, guest: rows[0] };
  });
}

export async function addGuests(
  eventId: string,
  ownerId: string,
  inputs: GuestRow[],
): Promise<GuestResult> {
  return withPackageWrite(ownerId, async (db): Promise<GuestResult> => {
    if (!(await ownedEvent(eventId, ownerId, db))) {
      return { ok: false, error: "event_not_found" };
    }
    // Package enforcement (plan M8): the per-event guest limit on the
    // whole batch, then the personal-links and csv-import flags.
    const within = await assertWithinLimit(
      ownerId,
      "add_guests",
      inputs.length,
      eventId,
      db,
    );
    if (!within.ok) return { ok: false, error: within.error };
    if (!(await hasFeature(ownerId, "personal_links", db))) {
      return { ok: false, error: "feature_disabled" };
    }
    if (!(await hasFeature(ownerId, "csv_import", db))) {
      return { ok: false, error: "feature_disabled" };
    }
    if (inputs.length === 0) return { ok: true, guests: [], count: 0 };
    await ensureGroups(eventId, inputs.map((i) => i.group), db);
    const rows = await db
      .insert(schema.guest)
      .values(
        inputs.map((input) => ({
          id: randomUUID(),
          eventId,
          name: input.name,
          group: cleanGroup(input.group),
          notes: input.notes,
          phone: normalizePhone(input.phone),
          code: newGuestCode(),
        })),
      )
      .returning();
    return { ok: true, guests: rows, count: rows.length };
  });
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
  await ensureGroups(eventId, [input.group]);
  const rows = await getDb()
    .update(schema.guest)
    .set({
      name: input.name,
      group: cleanGroup(input.group),
      notes: input.notes,
      ...(input.phone === undefined ? {} : { phone: normalizePhone(input.phone) ?? null }),
    })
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

/** Groups of an event, with the number of guests in each. */
export async function listGroups(eventId: string, ownerId: string) {
  if (!(await ownedEvent(eventId, ownerId))) return null;
  const groups = await getDb()
    .select()
    .from(schema.guestGroup)
    .where(eq(schema.guestGroup.eventId, eventId))
    .orderBy(asc(schema.guestGroup.name));
  const counts = await getDb()
    .select({ name: schema.guest.group, n: sql<number>`count(*)::int` })
    .from(schema.guest)
    .where(eq(schema.guest.eventId, eventId))
    .groupBy(schema.guest.group);
  const byName = new Map(counts.map((c) => [c.name, c.n]));
  return groups.map((g) => ({ id: g.id, name: g.name, guests: byName.get(g.name) ?? 0 }));
}

export async function createGroup(
  eventId: string,
  ownerId: string,
  name: string,
): Promise<GroupResult> {
  if (!(await ownedEvent(eventId, ownerId))) return { ok: false, error: "event_not_found" };
  const clean = cleanGroup(name);
  if (!clean) return { ok: false, error: "name_required" };
  const rows = await getDb()
    .insert(schema.guestGroup)
    .values({ id: randomUUID(), eventId, name: clean })
    .onConflictDoNothing()
    .returning();
  return rows.length ? { ok: true } : { ok: false, error: "group_exists" };
}

async function ownedGroup(groupId: string, eventId: string, ownerId: string) {
  if (!(await ownedEvent(eventId, ownerId))) return null;
  const rows = await getDb()
    .select()
    .from(schema.guestGroup)
    .where(and(eq(schema.guestGroup.id, groupId), eq(schema.guestGroup.eventId, eventId)))
    .limit(1);
  return rows[0] ?? null;
}

/** Renames a group and moves its guests to the new name. */
export async function renameGroup(
  groupId: string,
  eventId: string,
  ownerId: string,
  name: string,
): Promise<GroupResult> {
  const group = await ownedGroup(groupId, eventId, ownerId);
  if (!group) return { ok: false, error: "group_not_found" };
  const clean = cleanGroup(name);
  if (!clean) return { ok: false, error: "name_required" };
  if (clean === group.name) return { ok: true };
  const taken = await getDb()
    .select({ id: schema.guestGroup.id })
    .from(schema.guestGroup)
    .where(and(eq(schema.guestGroup.eventId, eventId), eq(schema.guestGroup.name, clean)))
    .limit(1);
  if (taken.length) return { ok: false, error: "group_exists" };
  await getDb().transaction(async (tx) => {
    await tx.update(schema.guestGroup).set({ name: clean }).where(eq(schema.guestGroup.id, groupId));
    await tx
      .update(schema.guest)
      .set({ group: clean })
      .where(and(eq(schema.guest.eventId, eventId), eq(schema.guest.group, group.name)));
  });
  return { ok: true };
}

/** Deletes a group; its guests stay and become ungrouped. */
export async function deleteGroup(
  groupId: string,
  eventId: string,
  ownerId: string,
): Promise<GroupResult> {
  const group = await ownedGroup(groupId, eventId, ownerId);
  if (!group) return { ok: false, error: "group_not_found" };
  await getDb().transaction(async (tx) => {
    await tx
      .update(schema.guest)
      .set({ group: null })
      .where(and(eq(schema.guest.eventId, eventId), eq(schema.guest.group, group.name)));
    await tx.delete(schema.guestGroup).where(eq(schema.guestGroup.id, groupId));
  });
  return { ok: true };
}

/** Marks guests as sent (or not sent) by hand. */
export async function setGuestsSent(
  guestIds: string[],
  eventId: string,
  ownerId: string,
  sent: boolean,
): Promise<GuestResult> {
  if (!(await ownedEvent(eventId, ownerId))) return { ok: false, error: "event_not_found" };
  if (guestIds.length === 0) return { ok: true, count: 0 };
  const rows = await getDb()
    .update(schema.guest)
    .set({ sentAt: sent ? new Date() : null })
    .where(and(eq(schema.guest.eventId, eventId), inArray(schema.guest.id, guestIds)))
    .returning({ id: schema.guest.id });
  return { ok: true, count: rows.length };
}

/** Sets the largest party one guest may RSVP for (null = event default). */
export async function setGuestMaxParty(
  guestId: string,
  eventId: string,
  ownerId: string,
  maxParty: number | null,
): Promise<GuestResult> {
  if (!(await ownedGuest(guestId, eventId, ownerId))) {
    return { ok: false, error: "guest_not_found" };
  }
  const value =
    maxParty == null || !Number.isInteger(maxParty) || maxParty < 1
      ? null
      : Math.min(100, maxParty);
  const rows = await getDb()
    .update(schema.guest)
    .set({ maxParty: value })
    .where(eq(schema.guest.id, guestId))
    .returning();
  return { ok: true, guest: rows[0] };
}

export type ImportPreview = {
  total: number;
  rows: GuestRow[];
  /** Names that appear twice in the file or already exist on the event. */
  duplicates: string[];
  /** Guests the event can still take; null = no per-event limit. */
  remaining: number | null;
};

/** Shows what an import would do, without saving anything. */
export async function previewImport(
  eventId: string,
  ownerId: string,
  rows: GuestRow[],
): Promise<ImportPreview | null> {
  if (!(await ownedEvent(eventId, ownerId))) return null;
  const existing = await getDb()
    .select({ name: schema.guest.name })
    .from(schema.guest)
    .where(eq(schema.guest.eventId, eventId));
  const known = new Set(existing.map((g) => g.name.trim().toLowerCase()));
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const row of rows) {
    const key = row.name.trim().toLowerCase();
    if (known.has(key) || seen.has(key)) duplicates.add(row.name);
    seen.add(key);
  }
  const effective = await getEffectivePackage(ownerId);
  const remaining = effective
    ? Math.max(0, effective.pkg.maxGuestsPerEvent - existing.length)
    : 0;
  return { total: rows.length, rows: rows.slice(0, 50), duplicates: [...duplicates], remaining };
}
