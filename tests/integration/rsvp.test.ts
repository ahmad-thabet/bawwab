import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import { createAdminUser } from "@/server/services/setup";
import { createEvent, updateEvent } from "@/server/services/events";
import { publishEvent } from "@/server/services/publish";
import { addGuest } from "@/server/services/guests";
import {
  getRsvpForGuest,
  listRsvps,
  rsvpStats,
  submitRsvp,
} from "@/server/services/rsvp";
import { assignPackage, createPackage } from "@/server/services/packages";
import { grantTestPackage } from "./helpers";

process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";

let ownerId: string;
let eventId: string;
let guestCode: string;
let guestId: string;

beforeAll(async () => {
  const stamp = Date.now();
  await createAdminUser({
    name: "RsvpHost",
    email: `rsvp-${stamp}@example.com`,
    password: "password-123",
  });
  const users = await getDb().select().from(schema.user);
  ownerId = users.find((u) => u.name === "RsvpHost")!.id;
  await grantTestPackage(ownerId);
  const created = await createEvent({
    ownerId,
    templateKey: "wedding-classic",
    title: "RSVP test",
    locale: "en",
  });
  if (!created.ok) throw new Error("setup failed");
  eventId = created.event.id;
  await updateEvent({
    id: eventId,
    ownerId,
    content: { couple_names: "A & B", date: "2026-06-20", venue: "Hall" },
    rsvpEnabled: true,
    maxPartySize: 3,
  });
  const published = await publishEvent(eventId, ownerId);
  if (!published.ok) throw new Error("setup failed");
  const added = await addGuest(eventId, ownerId, { name: "Rsvp Guest" });
  if (!added.ok || !added.guest) throw new Error("setup failed");
  guestCode = added.guest.code;
  guestId = added.guest.id;
});

describe("rsvp", () => {
  it("a guest submits an RSVP and the client sees it", async () => {
    const result = await submitRsvp(guestCode, {
      status: "yes",
      partySize: 2,
      note: "Can't wait",
    });
    expect(result.ok).toBe(true);
    const rows = await listRsvps(eventId, ownerId);
    expect(rows).toHaveLength(1);
    expect(rows![0].guest.name).toBe("Rsvp Guest");
    expect(rows![0].rsvp.status).toBe("yes");
    expect(rows![0].rsvp.partySize).toBe(2);
    const stats = await rsvpStats(eventId, ownerId);
    expect(stats).toEqual({ yes: 1, no: 0, seats: 2 });
  });

  it("the guest can edit until the deadline", async () => {
    const result = await submitRsvp(guestCode, { status: "no" });
    expect(result.ok).toBe(true);
    const rsvp = await getRsvpForGuest(guestId);
    expect(rsvp?.status).toBe("no");
    expect(rsvp?.partySize).toBe(0);
    const rows = await listRsvps(eventId, ownerId);
    expect(rows).toHaveLength(1); // still one response per guest
  });

  it("enforces the party-size cap", async () => {
    const result = await submitRsvp(guestCode, { status: "yes", partySize: 4 });
    expect(result).toEqual({ ok: false, error: "invalid_input" });
  });

  it("blocks after the deadline", async () => {
    await updateEvent({
      id: eventId,
      ownerId,
      rsvpDeadline: new Date(Date.now() - 60_000),
    });
    const result = await submitRsvp(guestCode, { status: "yes", partySize: 1 });
    expect(result).toEqual({ ok: false, error: "deadline_passed" });
    await updateEvent({ id: eventId, ownerId, rsvpDeadline: null });
  });

  it("blocks when the event has RSVP disabled", async () => {
    await updateEvent({ id: eventId, ownerId, rsvpEnabled: false });
    const result = await submitRsvp(guestCode, { status: "yes" });
    expect(result).toEqual({ ok: false, error: "rsvp_disabled" });
    await updateEvent({ id: eventId, ownerId, rsvpEnabled: true });
  });

  it("blocks when the package lacks the rsvp flag", async () => {
    const pkg = await createPackage({
      name: `no-rsvp-${Date.now()}`,
      maxEvents: 5,
      maxGuestsPerEvent: 10,
      allowedTemplates: ["wedding-classic", "birthday-fun"],
      personalLinks: true,
      csvImport: true,
      rsvp: false,
    });
    await assignPackage(ownerId, pkg.id);
    const result = await submitRsvp(guestCode, { status: "yes" });
    expect(result).toEqual({ ok: false, error: "rsvp_disabled" });
  });

  it("rejects unknown codes", async () => {
    expect(await submitRsvp("nope", { status: "yes" })).toEqual({
      ok: false,
      error: "not_available",
    });
  });
});
