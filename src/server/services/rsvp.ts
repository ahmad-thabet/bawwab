import { randomUUID } from "node:crypto";

import { asc, eq } from "drizzle-orm";

import { getDb, schema } from "../db";
import { getEvent } from "./events";
import { resolveGuestCode, type Guest } from "./guests";
import { hasFeature } from "./packages";

export type Rsvp = typeof schema.rsvpResponse.$inferSelect;

export type RsvpResult =
  | { ok: true; rsvp: Rsvp }
  | {
      ok: false;
      error:
        | "not_available"
        | "rsvp_disabled"
        | "deadline_passed"
        | "invalid_input";
    };

export type RsvpInput = {
  status: "yes" | "no";
  partySize?: number;
  note?: string;
};

/**
 * Submits or updates a guest's RSVP from their personal link
 * (plan v0.2.0; editing is allowed until the deadline, plan Q1).
 * No account, no tracking: the guest's code is their identity.
 */
export async function submitRsvp(
  code: string,
  input: RsvpInput,
): Promise<RsvpResult> {
  const resolved = await resolveGuestCode(code);
  if (!resolved) return { ok: false, error: "not_available" };
  const { guest, event } = resolved;

  if (!event.rsvpEnabled) return { ok: false, error: "rsvp_disabled" };
  // Package flag (plan v0.2.0): rsvp must be in the owner's package.
  if (!(await hasFeature(event.ownerId, "rsvp"))) {
    return { ok: false, error: "rsvp_disabled" };
  }
  if (event.rsvpDeadline && event.rsvpDeadline < new Date()) {
    return { ok: false, error: "deadline_passed" };
  }
  if (input.status !== "yes" && input.status !== "no") {
    return { ok: false, error: "invalid_input" };
  }
  const partySize = input.status === "no" ? 0 : (input.partySize ?? 1);
  if (
    !Number.isInteger(partySize) ||
    partySize < 0 ||
    (input.status === "yes" && partySize < 1) ||
    (event.maxPartySize != null && partySize > event.maxPartySize) ||
    (guest.maxParty != null && partySize > guest.maxParty) ||
    partySize > 100
  ) {
    return { ok: false, error: "invalid_input" };
  }
  const note = input.note?.trim().slice(0, 500) || null;
  const now = new Date();
  const rows = await getDb()
    .insert(schema.rsvpResponse)
    .values({
      id: randomUUID(),
      guestId: guest.id,
      eventId: event.id,
      status: input.status,
      partySize,
      note,
      respondedAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: schema.rsvpResponse.guestId,
      set: { status: input.status, partySize, note, updatedAt: now },
    })
    .returning();
  return { ok: true, rsvp: rows[0] };
}

/** The guest's own RSVP, for pre-filling their form. */
export async function getRsvpForGuest(guestId: string): Promise<Rsvp | null> {
  const rows = await getDb()
    .select()
    .from(schema.rsvpResponse)
    .where(eq(schema.rsvpResponse.guestId, guestId))
    .limit(1);
  return rows[0] ?? null;
}

export type RsvpRow = { guest: Guest; rsvp: Rsvp };

/** All RSVPs for an event, owner-scoped (client list view). */
export async function listRsvps(
  eventId: string,
  ownerId: string,
): Promise<RsvpRow[] | null> {
  if (!(await getEvent(eventId, ownerId))) return null;
  const rows = await getDb()
    .select({ guest: schema.guest, rsvp: schema.rsvpResponse })
    .from(schema.rsvpResponse)
    .innerJoin(schema.guest, eq(schema.rsvpResponse.guestId, schema.guest.id))
    .where(eq(schema.rsvpResponse.eventId, eventId))
    .orderBy(asc(schema.guest.name));
  return rows;
}

/** RSVP counts for the event header. */
export async function rsvpStats(
  eventId: string,
  ownerId: string,
): Promise<{ yes: number; no: number; seats: number } | null> {
  const rows = await listRsvps(eventId, ownerId);
  if (!rows) return null;
  return {
    yes: rows.filter((r) => r.rsvp.status === "yes").length,
    no: rows.filter((r) => r.rsvp.status === "no").length,
    seats: rows
      .filter((r) => r.rsvp.status === "yes")
      .reduce((sum, r) => sum + r.rsvp.partySize, 0),
  };
}
