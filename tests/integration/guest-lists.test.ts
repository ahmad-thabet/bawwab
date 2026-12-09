import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import { createEvent, updateEvent } from "@/server/services/events";
import {
  addGuest,
  createGroup,
  deleteGroup,
  listGroups,
  listGuests,
  previewImport,
  renameGroup,
  setGuestMaxParty,
  setGuestsSent,
} from "@/server/services/guests";
import { publishEvent } from "@/server/services/publish";
import { submitRsvp } from "@/server/services/rsvp";
import { createAdminUser } from "@/server/services/setup";
import { grantTestPackage } from "./helpers";

process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";

let ownerId: string;
let eventId: string;
const STRANGER = "not-the-owner";

beforeAll(async () => {
  await createAdminUser({
    name: "ListsHost",
    email: `lists-${Date.now()}@example.com`,
    password: "password-123",
  });
  const users = await getDb().select().from(schema.user);
  ownerId = users.find((u) => u.name === "ListsHost")!.id;
  await grantTestPackage(ownerId);
  const created = await createEvent({
    ownerId,
    templateKey: "wedding-classic",
    title: "Lists test",
    locale: "en",
  });
  if (!created.ok) throw new Error("setup failed");
  eventId = created.event.id;
  await updateEvent({
    id: eventId,
    ownerId,
    content: { couple_names: "A & B", date: "2026-06-20", venue: "Hall" },
    rsvpEnabled: true,
    maxPartySize: 5,
  });
  const published = await publishEvent(eventId, ownerId);
  if (!published.ok) throw new Error("setup failed");
});

describe("guest groups", () => {
  it("creates, renames and deletes a group, moving guests with it", async () => {
    expect((await createGroup(eventId, ownerId, "Family")).ok).toBe(true);
    expect(await createGroup(eventId, ownerId, "Family")).toEqual({ ok: false, error: "group_exists" });
    await addGuest(eventId, ownerId, { name: "Dummy One", group: "Family" });
    await addGuest(eventId, ownerId, { name: "Dummy Two", group: "Friends" }); // auto-creates "Friends"
    let groups = (await listGroups(eventId, ownerId))!;
    expect(groups.map((g) => [g.name, g.guests])).toEqual([["Family", 1], ["Friends", 1]]);

    const family = groups.find((g) => g.name === "Family")!;
    expect((await renameGroup(family.id, eventId, ownerId, "Relatives")).ok).toBe(true);
    const renamed = (await listGuests(eventId, ownerId))!.find((g) => g.name === "Dummy One")!;
    expect(renamed.group).toBe("Relatives");

    groups = (await listGroups(eventId, ownerId))!;
    const friends = groups.find((g) => g.name === "Friends")!;
    expect((await deleteGroup(friends.id, eventId, ownerId)).ok).toBe(true);
    const two = (await listGuests(eventId, ownerId))!.find((g) => g.name === "Dummy Two")!;
    expect(two.group).toBeNull();
  });

  it("is isolated per owner", async () => {
    const groups = (await listGroups(eventId, ownerId))!;
    expect(await listGroups(eventId, STRANGER)).toBeNull();
    expect(await createGroup(eventId, STRANGER, "Hack")).toEqual({ ok: false, error: "event_not_found" });
    expect(await renameGroup(groups[0].id, eventId, STRANGER, "x")).toEqual({ ok: false, error: "group_not_found" });
    expect(await deleteGroup(groups[0].id, eventId, STRANGER)).toEqual({ ok: false, error: "group_not_found" });
    expect(await setGuestsSent(["x"], eventId, STRANGER, true)).toEqual({ ok: false, error: "event_not_found" });
  });
});

describe("per-guest party size", () => {
  it("caps the RSVP at the guest's own maximum, server-side", async () => {
    const added = await addGuest(eventId, ownerId, { name: "Dummy Party" });
    if (!added.ok || !added.guest) throw new Error("setup failed");
    const { id, code } = added.guest;
    // Default is unchanged: the event maximum (5) applies.
    expect((await submitRsvp(code, { status: "yes", partySize: 5 })).ok).toBe(true);
    await setGuestMaxParty(id, eventId, ownerId, 2);
    expect(await submitRsvp(code, { status: "yes", partySize: 3 })).toEqual({ ok: false, error: "invalid_input" });
    expect((await submitRsvp(code, { status: "yes", partySize: 2 })).ok).toBe(true);
    await setGuestMaxParty(id, eventId, ownerId, null);
    expect((await submitRsvp(code, { status: "yes", partySize: 4 })).ok).toBe(true);
    expect(await setGuestMaxParty(id, eventId, STRANGER, 1)).toEqual({ ok: false, error: "guest_not_found" });
  });
});

describe("sent status", () => {
  it("marks guests sent and not sent", async () => {
    const guests = (await listGuests(eventId, ownerId))!;
    const ids = guests.slice(0, 2).map((g) => g.id);
    const done = await setGuestsSent(ids, eventId, ownerId, true);
    expect(done.ok && done.count).toBe(2);
    const after = (await listGuests(eventId, ownerId))!;
    expect(after.filter((g) => g.sentAt).length).toBe(2);
    await setGuestsSent(ids, eventId, ownerId, false);
    expect((await listGuests(eventId, ownerId))!.filter((g) => g.sentAt).length).toBe(0);
  });
});

describe("import preview", () => {
  it("flags duplicates and reports the remaining limit without saving", async () => {
    const before = (await listGuests(eventId, ownerId))!.length;
    const preview = await previewImport(eventId, ownerId, [
      { name: "Dummy One" },
      { name: "New Person" },
      { name: "new person" },
    ]);
    expect(preview!.total).toBe(3);
    expect(preview!.duplicates.sort()).toEqual(["Dummy One", "new person"].sort());
    expect(preview!.remaining).toBeGreaterThan(0);
    expect((await listGuests(eventId, ownerId))!.length).toBe(before);
    expect(await previewImport(eventId, STRANGER, [{ name: "x" }])).toBeNull();
  });
});
