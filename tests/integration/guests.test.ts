import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import { createAdminUser } from "@/server/services/setup";
import { createEvent } from "@/server/services/events";
import { publishEvent } from "@/server/services/publish";
import {
  addGuest,
  addGuests,
  guestStats,
  listGuests,
  regenerateGuestCode,
  resolveGuestCode,
  revokeGuest,
} from "@/server/services/guests";
import { parseGuestCsv } from "@/server/csv";
import { grantTestPackage } from "./helpers";

let ownerId: string;
let eventId: string;

beforeAll(async () => {
  process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";
  await createAdminUser({
    name: "Host",
    email: `host-${Date.now()}@example.com`,
    password: "password-123",
  });
  const users = await getDb().select().from(schema.user);
  ownerId = users.find((u) => u.name === "Host")!.id;
  await grantTestPackage(ownerId);
  const created = await createEvent({
    ownerId,
    templateKey: "wedding-classic",
    title: "Guests test",
    locale: "en",
  });
  if (!created.ok) throw new Error("setup failed");
  eventId = created.event.id;
});

describe("guests service", () => {
  it("imports a 500-row CSV with Arabic names", async () => {
    const csv = Array.from({ length: 500 }, (_, i) => `ضيف ${i},عائلة`).join("\n");
    const { rows, errors } = parseGuestCsv(csv);
    expect(errors).toEqual([]);
    const result = await addGuests(eventId, ownerId, rows);
    if (!result.ok) throw new Error("import failed");
    expect(result.count).toBe(500);
    const guests = await listGuests(eventId, ownerId);
    expect(guests).toHaveLength(500);
    expect(guests![0].code).toHaveLength(22);
  });

  it("scopes guests by owner", async () => {
    expect(await listGuests(eventId, "other-user")).toBeNull();
    const result = await addGuest(eventId, "other-user", { name: "x" });
    expect(result).toEqual({ ok: false, error: "event_not_found" });
  });

  it("resolves codes only for published, non-revoked guests", async () => {
    const added = await addGuest(eventId, ownerId, { name: "Visible Guest" });
    if (!added.ok || !added.guest) throw new Error("setup failed");
    const guest = added.guest;

    // Draft event: not resolvable.
    expect(await resolveGuestCode(guest.code)).toBeNull();

    await publishEvent(eventId, ownerId).catch(() => undefined);
    const { updateEvent } = await import("@/server/services/events");
    await updateEvent({
      id: eventId,
      ownerId,
      content: { couple_names: "A & B", date: "2026-06-20", venue: "Hall" },
    });
    await publishEvent(eventId, ownerId);

    const resolved = await resolveGuestCode(guest.code);
    expect(resolved?.guest.name).toBe("Visible Guest");
    expect(resolved?.event.id).toBe(eventId);

    // Revoke: code stops resolving.
    await revokeGuest(guest.id, eventId, ownerId);
    expect(await resolveGuestCode(guest.code)).toBeNull();

    // Regenerate: old code dead, new code resolves.
    const regenerated = await regenerateGuestCode(guest.id, eventId, ownerId);
    if (!regenerated.ok || !regenerated.guest) throw new Error("regen failed");
    expect(regenerated.guest.code).not.toBe(guest.code);
    expect(await resolveGuestCode(guest.code)).toBeNull();
    // Still revoked after regenerate (revocation is separate from the code).
    expect(await resolveGuestCode(regenerated.guest.code)).toBeNull();
  });

  it("counts opened vs not-opened", async () => {
    const stats = await guestStats(eventId, ownerId);
    expect(stats?.total).toBeGreaterThan(0);
    expect(stats?.opened).toBe(0);
  });
});
