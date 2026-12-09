import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import { createEvent } from "@/server/services/events";
import { addGuest } from "@/server/services/guests";
import { deleteEventAndData, exportMyData } from "@/server/services/privacy";
import { submitRsvp } from "@/server/services/rsvp";
import { createAdminUser } from "@/server/services/setup";
import { createFakeBlobStore } from "@/server/uploads/store";
import { grantTestPackage } from "./helpers";

process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";

let aId: string;
let bId: string;

async function makeUser(name: string) {
  await createAdminUser({ name, email: `${name}-${Date.now()}@example.com`, password: "password-123" });
  const users = await getDb().select().from(schema.user);
  const id = users.find((u) => u.name === name)!.id;
  await grantTestPackage(id);
  return id;
}

async function makeEvent(ownerId: string, title: string) {
  const r = await createEvent({ ownerId, templateKey: "wedding-classic", title, locale: "en" });
  if (!r.ok) throw new Error("setup failed");
  return r.event.id;
}

beforeAll(async () => {
  aId = await makeUser("PrivacyA");
  bId = await makeUser("PrivacyB");
});

describe("delete and export my data", () => {
  it("deletes an event with guests, rsvps and blobs, and writes an audit row", async () => {
    const eventId = await makeEvent(aId, "Delete me");
    await getDb().update(schema.event).set({ rsvpEnabled: true }).where(eq(schema.event.id, eventId));
    const g = await addGuest(eventId, aId, { name: "Dummy Guest" });
    if (!g.ok || !g.guest) throw new Error("setup failed");
    await submitRsvp(g.guest.code, { status: "yes", partySize: 1 });
    const store = createFakeBlobStore();
    const url = await store.put("k1", new Uint8Array([1]), "image/png");
    await getDb().insert(schema.upload).values({ id: `up-${Date.now()}`, ownerId: aId, eventId, url, bytes: 1, mime: "image/png" });

    expect(await deleteEventAndData(eventId, bId, store)).toBe(false); // not the owner
    expect(store.objects.size).toBe(1);

    expect(await deleteEventAndData(eventId, aId, store)).toBe(true);
    expect(store.objects.size).toBe(0);
    const db = getDb();
    expect(await db.select().from(schema.event).where(eq(schema.event.id, eventId))).toHaveLength(0);
    expect(await db.select().from(schema.guest).where(eq(schema.guest.eventId, eventId))).toHaveLength(0);
    expect(await db.select().from(schema.rsvpResponse).where(eq(schema.rsvpResponse.eventId, eventId))).toHaveLength(0);
    const audit = (await db.select().from(schema.auditLog).where(eq(schema.auditLog.target, eventId)))[0];
    expect(audit.action).toBe("event.delete");
    expect(audit.detail).not.toContain("Dummy");
  });

  it("exports only the caller's own data", async () => {
    const a = await makeEvent(aId, "A event");
    const b = await makeEvent(bId, "B event");
    await addGuest(a, aId, { name: "Dummy A guest" });
    await addGuest(b, bId, { name: "Dummy B guest" });
    const data = await exportMyData(aId);
    const text = JSON.stringify(data);
    expect(text).toContain("Dummy A guest");
    expect(text).not.toContain("Dummy B guest");
    expect(text).not.toContain("B event");
    expect(data.account?.id).toBe(aId);
    expect(text).not.toMatch(/password|token/i);
  });
});

describe("invitation message and phone", () => {
  it("rejects a bad template, stores a good one, and saves a normalized phone", async () => {
    const { updateEvent } = await import("@/server/services/events");
    const id = await makeEvent(aId, "Msg event");
    const bad = await updateEvent({ id, ownerId: aId, messageEn: "{nope} {link}" });
    expect(bad).toEqual({ ok: false, error: "invalid_message" });
    const good = await updateEvent({ id, ownerId: aId, messageEn: "{greeting} {link}" });
    expect(good.ok && good.event.messageEn).toBe("{greeting} {link}");
    const g = await addGuest(id, aId, { name: "Dummy Phone", phone: "+1 555 010 0199" });
    expect(g.ok && g.guest?.phone).toBe("15550100199");
  });
});
