import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import { createAdminUser } from "@/server/services/setup";
import { createEvent, listEvents, updateEvent } from "@/server/services/events";
import { addGuest, addGuests, listGuests, resolveGuestCode } from "@/server/services/guests";
import { publishEvent } from "@/server/services/publish";
import {
  assignPackage,
  createPackage,
  getEffectivePackage,
} from "@/server/services/packages";

process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";

let stamp: number;

async function makeUser(label: string): Promise<string> {
  await createAdminUser({
    name: label,
    email: `${label.toLowerCase()}-${stamp}-${Math.random()
      .toString(36)
      .slice(2, 8)}@example.com`,
    password: "password-123",
  });
  const users = await getDb().select().from(schema.user);
  return users.find((u) => u.name === label)!.id;
}

beforeAll(() => {
  stamp = Date.now();
});

describe("packages and limits", () => {
  it("gives a user with no subscription the default Free package", async () => {
    const userId = await makeUser("Freebie");
    const effective = await getEffectivePackage(userId);
    expect(effective?.pkg.name).toBe("Free");
    expect(effective?.subscription).toBeNull();
  });

  it("blocks creating events over the package limit, server-side", async () => {
    const userId = await makeUser("EventLimit");
    const pkg = await createPackage({
      name: `tiny-events-${stamp}`,
      maxEvents: 1,
      maxGuestsPerEvent: 10,
      allowedTemplates: ["wedding-classic", "birthday-fun"],
      personalLinks: true,
      csvImport: true,
    });
    await assignPackage(userId, pkg.id);
    const first = await createEvent({
      ownerId: userId,
      templateKey: "wedding-classic",
      title: "One",
      locale: "en",
    });
    expect(first.ok).toBe(true);
    const second = await createEvent({
      ownerId: userId,
      templateKey: "wedding-classic",
      title: "Two",
      locale: "en",
    });
    expect(second).toEqual({ ok: false, error: "limit_exceeded" });
  });

  it("blocks guests over the per-event limit, server-side", async () => {
    const userId = await makeUser("GuestLimit");
    const pkg = await createPackage({
      name: `tiny-guests-${stamp}`,
      maxEvents: 5,
      maxGuestsPerEvent: 2,
      allowedTemplates: ["wedding-classic", "birthday-fun"],
      personalLinks: true,
      csvImport: true,
    });
    await assignPackage(userId, pkg.id);
    const created = await createEvent({
      ownerId: userId,
      templateKey: "wedding-classic",
      title: "Party",
      locale: "en",
    });
    if (!created.ok) throw new Error("setup failed");
    const eventId = created.event.id;
    expect((await addGuest(eventId, userId, { name: "A" })).ok).toBe(true);
    expect((await addGuest(eventId, userId, { name: "B" })).ok).toBe(true);
    expect(await addGuest(eventId, userId, { name: "C" })).toEqual({
      ok: false,
      error: "limit_exceeded",
    });
    const bulk = await addGuests(eventId, userId, [{ name: "D" }]);
    expect(bulk).toEqual({ ok: false, error: "limit_exceeded" });
  });

  it("enforces the total-guests limit across events", async () => {
    const userId = await makeUser("TotalLimit");
    const pkg = await createPackage({
      name: `total-${stamp}`,
      maxEvents: 5,
      maxGuestsPerEvent: 10,
      maxTotalGuests: 1,
      allowedTemplates: ["wedding-classic", "birthday-fun"],
      personalLinks: true,
      csvImport: true,
    });
    await assignPackage(userId, pkg.id);
    const created = await createEvent({
      ownerId: userId,
      templateKey: "wedding-classic",
      title: "Total",
      locale: "en",
    });
    if (!created.ok) throw new Error("setup failed");
    const eventId = created.event.id;
    expect((await addGuest(eventId, userId, { name: "A" })).ok).toBe(true);
    expect(await addGuest(eventId, userId, { name: "B" })).toEqual({
      ok: false,
      error: "limit_exceeded",
    });
  });

  it("holds account-wide limits when manual adds, imports and event creation overlap", async () => {
    const ownerId = await makeUser("ConcurrentLimits");
    const pkg = await createPackage({ name: `concurrent-${stamp}`, maxEvents: 2, maxGuestsPerEvent: 2, maxTotalGuests: 2, allowedTemplates: ["wedding-classic"], personalLinks: true, csvImport: true });
    await assignPackage(ownerId, pkg.id);
    const create = (title: string) => createEvent({ ownerId, templateKey: "wedding-classic", title, locale: "en" });
    const initial = await Promise.all([create("One"), create("Two"), create("Three")]);
    expect(initial.filter((result) => result.ok)).toHaveLength(2);
    expect(initial.filter((result) => !result.ok)).toEqual([{ ok: false, error: "limit_exceeded" }]);
    const [a, b] = await listEvents(ownerId);
    const imports = await Promise.all([
      addGuest(a.id, ownerId, { name: "Test Guest 01" }),
      addGuests(b.id, ownerId, [{ name: "Test Guest 02" }, { name: "Test Guest 03" }]),
      addGuest(b.id, ownerId, { name: "Test Guest 04" }),
    ]);
    const guests = [...((await listGuests(a.id, ownerId)) ?? []), ...((await listGuests(b.id, ownerId)) ?? [])];
    expect(guests).toHaveLength(2);
    expect(guests.filter((guest) => ["Test Guest 02", "Test Guest 03"].includes(guest.name))).toHaveLength(imports[1].ok ? 2 : 0);
    expect(imports.some((result) => !result.ok && result.error === "limit_exceeded")).toBe(true);
  });

  it("enforces feature flags and the template allow-list", async () => {
    const userId = await makeUser("Flags");
    const pkg = await createPackage({
      name: `flags-${stamp}`,
      maxEvents: 5,
      maxGuestsPerEvent: 10,
      allowedTemplates: ["wedding-classic"],
      personalLinks: false,
      csvImport: false,
    });
    await assignPackage(userId, pkg.id);

    const disallowed = await createEvent({
      ownerId: userId,
      templateKey: "birthday-fun",
      title: "Nope",
      locale: "en",
    });
    expect(disallowed).toEqual({ ok: false, error: "template_not_allowed" });

    const created = await createEvent({
      ownerId: userId,
      templateKey: "wedding-classic",
      title: "Allowed",
      locale: "en",
    });
    if (!created.ok) throw new Error("setup failed");
    const eventId = created.event.id;

    expect(await addGuest(eventId, userId, { name: "A" })).toEqual({
      ok: false,
      error: "feature_disabled",
    });
    expect(await addGuests(eventId, userId, [{ name: "B" }])).toEqual({
      ok: false,
      error: "feature_disabled",
    });
  });

  it("grace: an expired subscription blocks new content but links keep working", async () => {
    const userId = await makeUser("Expired");
    const pkg = await createPackage({
      name: `exp-${stamp}`,
      maxEvents: 5,
      maxGuestsPerEvent: 10,
      allowedTemplates: ["wedding-classic", "birthday-fun"],
      personalLinks: true,
      csvImport: true,
    });
    await assignPackage(userId, pkg.id);

    const created = await createEvent({
      ownerId: userId,
      templateKey: "wedding-classic",
      title: "Grace",
      locale: "en",
    });
    if (!created.ok) throw new Error("setup failed");
    const eventId = created.event.id;
    const added = await addGuest(eventId, userId, { name: "Grace Guest" });
    if (!added.ok || !added.guest) throw new Error("setup failed");
    await updateEvent({
      id: eventId,
      ownerId: userId,
      content: { couple_names: "A & B", date: "2026-06-20", venue: "Hall" },
    });
    const published = await publishEvent(eventId, userId);
    if (!published.ok) throw new Error("setup failed: not published");

    // Expire the subscription (end date in the past).
    await assignPackage(userId, pkg.id, new Date(Date.now() - 60_000));

    // New content is blocked...
    expect(
      await createEvent({
        ownerId: userId,
        templateKey: "wedding-classic",
        title: "Blocked",
        locale: "en",
      }),
    ).toEqual({ ok: false, error: "no_subscription" });
    expect(await addGuest(eventId, userId, { name: "Late" })).toEqual({
      ok: false,
      error: "no_subscription",
    });
    expect(await publishEvent(eventId, userId)).toMatchObject({
      ok: false,
      error: "no_subscription",
    });

    // ...but the existing personal link still resolves.
    const resolved = await resolveGuestCode(added.guest.code);
    expect(resolved?.guest.name).toBe("Grace Guest");
  });
});
