import { eq, inArray } from "drizzle-orm";

import { getDb, schema } from "../db";
import { getBlobStore, type BlobStore } from "../uploads/store";
import { logAudit } from "./admin";
import { getEvent } from "./events";

/**
 * Deletes an event with its guests, groups, RSVPs and uploaded images
 * (plan v0.8.0 item 7). Database rows go first, in one cascade; blobs are
 * removed after, and a store failure is logged, never fatal. Writes an audit
 * row with counts only, no guest data.
 */
export async function deleteEventAndData(
  id: string,
  ownerId: string,
  store?: BlobStore,
): Promise<boolean> {
  const event = await getEvent(id, ownerId);
  if (!event) return false;
  const db = getDb();
  const uploads = await db
    .select({ url: schema.upload.url })
    .from(schema.upload)
    .where(eq(schema.upload.eventId, event.id));
  const guests = await db
    .select({ id: schema.guest.id })
    .from(schema.guest)
    .where(eq(schema.guest.eventId, event.id));
  await db.delete(schema.event).where(eq(schema.event.id, event.id));
  if (uploads.length > 0) {
    try {
      const blobStore = store ?? (await getBlobStore());
      for (const u of uploads) {
        try {
          await blobStore.del(u.url);
        } catch (error) {
          console.error("failed to delete blob", error);
        }
      }
    } catch (error) {
      console.error("blob store unavailable", error);
    }
  }
  await logAudit(
    ownerId,
    "event.delete",
    event.id,
    JSON.stringify({ guests: guests.length, uploads: uploads.length }),
  );
  return true;
}

/** Everything the client owns, as plain JSON. Never includes other users. */
export async function exportMyData(ownerId: string) {
  const db = getDb();
  const [me] = await db
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email })
    .from(schema.user)
    .where(eq(schema.user.id, ownerId));
  const events = await db.select().from(schema.event).where(eq(schema.event.ownerId, ownerId));
  const ids = events.map((e) => e.id);
  const none = ids.length === 0;
  const guests = none ? [] : await db.select().from(schema.guest).where(inArray(schema.guest.eventId, ids));
  const groups = none ? [] : await db.select().from(schema.guestGroup).where(inArray(schema.guestGroup.eventId, ids));
  const rsvps = none ? [] : await db.select().from(schema.rsvpResponse).where(inArray(schema.rsvpResponse.eventId, ids));
  const uploads = await db.select().from(schema.upload).where(eq(schema.upload.ownerId, ownerId));
  await logAudit(ownerId, "data.export", ownerId, JSON.stringify({ events: events.length, guests: guests.length }));
  return {
    exportedAt: new Date().toISOString(),
    account: me ?? null,
    events: events.map((e) => ({
      ...e,
      content: JSON.parse(e.content) as unknown,
      groups: groups.filter((g) => g.eventId === e.id).map((g) => g.name),
      guests: guests
        .filter((g) => g.eventId === e.id)
        .map((g) => ({ ...g, rsvp: rsvps.find((r) => r.guestId === g.id) ?? null })),
      uploads: uploads.filter((u) => u.eventId === e.id),
    })),
  };
}
