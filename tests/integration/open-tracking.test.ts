import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import { recordGuestOpen } from "@/server/open-tracking";
import { createAdminUser } from "@/server/services/setup";
import { createEvent } from "@/server/services/events";
import { addGuest } from "@/server/services/guests";
import { eq } from "drizzle-orm";
import { grantTestPackage } from "./helpers";

let ownerId: string;
let eventId: string;
let guestId: string;

const HUMAN_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1";

async function freshGuest() {
  const rows = await getDb()
    .select()
    .from(schema.guest)
    .where(eq(schema.guest.id, guestId));
  return rows[0];
}

beforeAll(async () => {
  process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";
  await createAdminUser({
    name: "Tracker",
    email: `tracker-${Date.now()}@example.com`,
    password: "password-123",
  });
  const users = await getDb().select().from(schema.user);
  ownerId = users.find((u) => u.name === "Tracker")!.id;
  await grantTestPackage(ownerId);
  const created = await createEvent({
    ownerId,
    templateKey: "wedding-classic",
    title: "Tracking test",
    locale: "en",
  });
  if (!created.ok) throw new Error("setup failed");
  eventId = created.event.id;
  const added = await addGuest(eventId, ownerId, { name: "Tracked Guest" });
  if (!added.ok || !added.guest) throw new Error("setup failed");
  guestId = added.guest.id;
});

describe("recordGuestOpen", () => {
  it("ignores preview bots", async () => {
    await recordGuestOpen(guestId, "WhatsApp/2.23.20.0 A");
    await recordGuestOpen(guestId, "facebookexternalhit/1.1");
    await recordGuestOpen(guestId, "Slackbot-LinkExpanding 1.0");
    const g = await freshGuest();
    expect(g.openCount).toBe(0);
    expect(g.firstOpenedAt).toBeNull();
    expect(g.lastOpenedAt).toBeNull();
  });

  it("counts a human open and sets first/last opened", async () => {
    await recordGuestOpen(guestId, HUMAN_UA);
    const g = await freshGuest();
    expect(g.openCount).toBe(1);
    expect(g.firstOpenedAt).not.toBeNull();
    expect(g.lastOpenedAt).not.toBeNull();
  });

  it("keeps the first open time and increments the count", async () => {
    const before = (await freshGuest()).firstOpenedAt!;
    await new Promise((r) => setTimeout(r, 20));
    await recordGuestOpen(guestId, HUMAN_UA);
    const g = await freshGuest();
    expect(g.openCount).toBe(2);
    expect(g.firstOpenedAt!.getTime()).toBe(before.getTime());
    expect(g.lastOpenedAt!.getTime()).toBeGreaterThanOrEqual(
      g.firstOpenedAt!.getTime(),
    );
  });
});

describe("daily open aggregates", () => {
  it("rolls human opens up per event and day; bots excluded", async () => {
    const { getDailyOpens } = await import("@/server/open-tracking");
    const { getDb, schema } = await import("@/server/db");
    const { eq } = await import("drizzle-orm");

    await recordGuestOpen(guestId, HUMAN_UA);
    await recordGuestOpen(guestId, "WhatsApp/2.23.20.0 A"); // bot: no row
    const today = new Date().toISOString().slice(0, 10);
    const rows = await getDailyOpens(eventId, 7);
    const todayRow = rows.find((r) => r.day === today);
    expect(todayRow).toBeTruthy();

    // The aggregate only ever stores event_id + day + count.
    const all = await getDb()
      .select()
      .from(schema.eventOpenDaily)
      .where(eq(schema.eventOpenDaily.eventId, eventId));
    expect(Object.keys(all[0]).sort()).toEqual(["count", "day", "eventId", "id"]);
  });
});
