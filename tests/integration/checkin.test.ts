import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import {
  checkinReport,
  createDoorLink,
  doorCheckIn,
  doorLookup,
  doorOfflineList,
  doorSearch,
  resolveDoor,
  revokeDoorLink,
} from "@/server/services/checkin";
import { createEvent, updateEvent } from "@/server/services/events";
import { addGuest, revokeGuest } from "@/server/services/guests";
import { publishEvent } from "@/server/services/publish";
import { createAdminUser } from "@/server/services/setup";
import { grantTestPackage } from "./helpers";

process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";

let ownerId: string;
let otherOwnerId: string;
let eventId: string;
let otherEventId: string;
let token: string;

async function user(name: string) {
  await createAdminUser({ name, email: `${name}-${Date.now()}@example.com`, password: "password-123" });
  const users = await getDb().select().from(schema.user);
  const id = users.find((u) => u.name === name)!.id;
  await grantTestPackage(id);
  return id;
}

async function makeEvent(owner: string, title: string) {
  const c = await createEvent({ ownerId: owner, templateKey: "wedding-classic", title, locale: "en" });
  if (!c.ok) throw new Error("setup failed");
  await updateEvent({ id: c.event.id, ownerId: owner, content: { couple_names: "A & B", date: "2099-06-20", venue: "Hall" }, rsvpEnabled: true });
  await publishEvent(c.event.id, owner);
  return c.event.id;
}

beforeAll(async () => {
  ownerId = await user("DoorOwner");
  otherOwnerId = await user("DoorOther");
  eventId = await makeEvent(ownerId, "Door test");
  otherEventId = await makeEvent(otherOwnerId, "Other door");
  token = (await createDoorLink(eventId, ownerId))!.token;
});

describe("door link", () => {
  it("is stored hashed, expires after the event, and only the owner can create it", async () => {
    expect(await createDoorLink(eventId, otherOwnerId)).toBeNull();
    const rows = await getDb().select().from(schema.doorLink).where(eq(schema.doorLink.eventId, eventId));
    expect(rows.some((r) => r.tokenHash === token)).toBe(false);
    expect(rows.find((r) => !r.revokedAt)!.expiresAt.getUTCFullYear()).toBe(2099);
    expect((await resolveDoor(token))?.id).toBe(eventId);
    expect(await resolveDoor("nope")).toBeNull();
  });

  it("a new link replaces the old one, and revoke works at once", async () => {
    const first = token;
    const second = (await createDoorLink(eventId, ownerId))!.token;
    expect(await resolveDoor(first)).toBeNull();
    expect(await resolveDoor(second)).not.toBeNull();
    expect(await revokeDoorLink(eventId, ownerId)).toBe(true);
    expect(await resolveDoor(second)).toBeNull();
    expect((await doorLookup(second, "x")).kind).toBe("link_invalid");
    token = (await createDoorLink(eventId, ownerId))!.token;
  });

  it("an expired link stops working", async () => {
    const t = (await createDoorLink(eventId, ownerId))!.token;
    await getDb().update(schema.doorLink).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(schema.doorLink.eventId, eventId));
    expect(await resolveDoor(t)).toBeNull();
    token = (await createDoorLink(eventId, ownerId))!.token;
  });

  it("writes audit rows", async () => {
    const audit = await getDb().select().from(schema.auditLog).where(eq(schema.auditLog.target, eventId));
    expect(audit.map((a) => a.action)).toEqual(expect.arrayContaining(["door.create", "door.revoke"]));
  });
});

describe("check-in", () => {
  it("gives distinct results and keeps the first check-in", async () => {
    const a = await addGuest(eventId, ownerId, { name: "Dummy Door A", group: "G1" });
    const b = await addGuest(eventId, ownerId, { name: "Dummy Door B", group: "G1" });
    const x = await addGuest(otherEventId, otherOwnerId, { name: "Dummy Elsewhere" });
    if (!a.ok || !b.ok || !x.ok || !a.guest || !b.guest || !x.guest) throw new Error("setup failed");

    expect((await doorLookup(token, "nonexistent")).kind).toBe("invalid");
    expect((await doorLookup(token, x.guest.code)).kind).toBe("wrong_event");
    await revokeGuest(b.guest.id, eventId, ownerId);
    expect((await doorLookup(token, b.guest.code)).kind).toBe("revoked");

    expect((await doorLookup(token, a.guest.code)).kind).toBe("ok");
    const first = await doorCheckIn(token, a.guest.code, 2);
    expect(first).toMatchObject({ kind: "checked_in", arrived: 2 });
    const again = await doorCheckIn(token, a.guest.code, 3);
    expect(again.kind).toBe("duplicate");
    if (again.kind === "duplicate" && first.kind === "checked_in") {
      expect(again.arrived).toBe(2);
      expect(again.at.getTime()).toBe(first.at.getTime());
    }
  });

  it("searches by name inside the event only", async () => {
    const hit = await doorSearch(token, "Door A");
    expect(Array.isArray(hit) && hit.map((g) => g.name)).toEqual(["Dummy Door A"]);
    const none = await doorSearch(token, "Elsewhere");
    expect(none).toEqual([]);
    expect(await doorSearch(token, "D")).toEqual([]);
  });

  it("reports arrived versus expected by group, owner only", async () => {
    const r = await checkinReport(eventId, ownerId);
    const g1 = r!.groups.find((g) => g.group === "G1")!;
    expect(g1).toMatchObject({ invited: 1, checkedIn: 1, arrived: 2 });
    expect(await checkinReport(eventId, otherOwnerId)).toBeNull();
  });
});

describe("offline list and queued check-ins", () => {
  it("returns the event's guests only, and keeps the first time on a late sync", async () => {
    const g = await addGuest(eventId, ownerId, { name: "Dummy Offline", group: "G2" });
    if (!g.ok || !g.guest) throw new Error("setup failed");
    const list = await doorOfflineList(token);
    if ("error" in list) throw new Error("list failed");
    expect(list.guests.some((x) => x.code === g.guest!.code)).toBe(true);
    expect(list.guests.some((x) => x.name === "Dummy Elsewhere")).toBe(false);

    const early = new Date(Date.now() - 60_000);
    const late = new Date(Date.now() - 30_000);
    const a = await doorCheckIn(token, g.guest.code, 1, early);
    expect(a.kind).toBe("checked_in");
    const b = await doorCheckIn(token, g.guest.code, 4, late);
    expect(b.kind).toBe("duplicate");
    if (b.kind === "duplicate") expect(b.at.getTime()).toBe(early.getTime());
    const future = await doorCheckIn(token, "nonexistent", 1, new Date(Date.now() + 86_400_000));
    expect(future.kind).toBe("invalid");
  });

  it("keeps one arrival and the earliest time when two devices sync in reverse order", async () => {
    const made = await addGuest(eventId, ownerId, { name: "Test Guest Reconnect" });
    if (!made.ok || !made.guest) throw new Error("fixture guest failed");
    const guest = made.guest;
    const later = new Date(Date.now() - 15_000);
    const earlier = new Date(Date.now() - 30_000);
    expect(await doorCheckIn(token, guest.code, 2, later)).toMatchObject({ kind: "checked_in", at: later });
    expect(await doorCheckIn(token, guest.code, 4, earlier)).toMatchObject({ kind: "duplicate", at: earlier, arrived: 2 });
    await Promise.all([doorCheckIn(token, guest.code, 2, later), doorCheckIn(token, guest.code, 4, earlier)]);
    const rows = await getDb().select().from(schema.checkin).where(eq(schema.checkin.guestId, guest.id));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ checkedInAt: earlier, arrived: 2 });
  });

});
