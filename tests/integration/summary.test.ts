import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import { createEvent, updateEvent } from "@/server/services/events";
import { addGuest, addGuests, revokeGuest } from "@/server/services/guests";
import { publishEvent } from "@/server/services/publish";
import { submitRsvp } from "@/server/services/rsvp";
import { createAdminUser } from "@/server/services/setup";
import { getEventSummary } from "@/server/services/summary";
import { grantTestPackage } from "./helpers";

process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";

let ownerId: string;
let eventId: string;

beforeAll(async () => {
  await createAdminUser({
    name: "SummaryHost",
    email: `summary-${Date.now()}@example.com`,
    password: "password-123",
  });
  const users = await getDb().select().from(schema.user);
  ownerId = users.find((u) => u.name === "SummaryHost")!.id;
  await grantTestPackage(ownerId);
  const created = await createEvent({
    ownerId,
    templateKey: "wedding-classic",
    title: "Summary test",
    locale: "en",
  });
  if (!created.ok) throw new Error("setup failed");
  eventId = created.event.id;
  await updateEvent({
    id: eventId,
    ownerId,
    content: { couple_names: "A & B", date: "2026-06-20", venue: "Hall" },
    rsvpEnabled: true,
  });
  if (!(await publishEvent(eventId, ownerId)).ok) throw new Error("setup failed");
});

describe("event summary", () => {
  it("matches a fixture of known size", async () => {
    const g = async (name: string, group?: string) => {
      const r = await addGuest(eventId, ownerId, { name, group });
      if (!r.ok || !r.guest) throw new Error("setup failed");
      return r.guest;
    };
    const a1 = await g("Dummy A1", "A");
    const a2 = await g("Dummy A2", "A");
    await g("Dummy A3", "A");
    const b1 = await g("Dummy B1", "B");
    await g("Dummy B2", "B");
    await g("Dummy N1");
    const gone = await g("Dummy Revoked", "A");
    await revokeGuest(gone.id, eventId, ownerId);

    await submitRsvp(a1.code, { status: "yes", partySize: 2 });
    await submitRsvp(a2.code, { status: "yes", partySize: 3 });
    await submitRsvp(b1.code, { status: "no" });
    await getDb().update(schema.guest).set({ openCount: 2 }).where(eq(schema.guest.id, a1.id));
    await getDb().update(schema.guest).set({ sentAt: new Date() }).where(eq(schema.guest.id, b1.id));

    const s = (await getEventSummary(eventId, ownerId))!;
    expect(s).toMatchObject({
      invited: 6,
      opened: 1,
      sent: 1,
      answered: 3,
      yes: 2,
      no: 1,
      noReply: 3,
      headcount: 5,
    });
    const a = s.byGroup.find((r) => r.group === "A")!;
    expect(a).toMatchObject({ invited: 3, yes: 2, no: 0, noReply: 1, headcount: 5, opened: 1 });
    const none = s.byGroup.find((r) => r.group === null)!;
    expect(none).toMatchObject({ invited: 1, noReply: 1 });
  });

  it("is owner-scoped", async () => {
    expect(await getEventSummary(eventId, "not-the-owner")).toBeNull();
  });

  it("answers for 1000 guests well under a second", async () => {
    const rows = Array.from({ length: 1000 }, (_, i) => ({ name: `Dummy Bulk ${i}`, group: `G${i % 10}` }));
    const added = await addGuests(eventId, ownerId, rows);
    expect(added.ok).toBe(true);
    const started = performance.now();
    const s = (await getEventSummary(eventId, ownerId))!;
    const ms = performance.now() - started;
    expect(s.invited).toBe(1006);
    expect(ms).toBeLessThan(1000);
  });
});
