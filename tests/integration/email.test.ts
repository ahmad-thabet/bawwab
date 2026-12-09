import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import { createEvent, updateEvent } from "@/server/services/events";
import { addGuest } from "@/server/services/guests";
import { emailStatusByGuest, runReminders, sendInvitations } from "@/server/services/mail";
import { createPackage, assignPackage } from "@/server/services/packages";
import { publishEvent } from "@/server/services/publish";
import { submitRsvp } from "@/server/services/rsvp";
import { createAdminUser } from "@/server/services/setup";

process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";

let ownerId: string;
let eventId: string;
const outbox: { to: string; text: string }[] = [];
const fake = async (m: { to: string; subject: string; text: string }) => {
  outbox.push({ to: m.to, text: m.text });
};

beforeAll(async () => {
  await createAdminUser({ name: "MailAdmin", email: `mailadmin-${Date.now()}@example.com`, password: "password-123" });
  ownerId = `mail-client-${Date.now()}`;
  await getDb().insert(schema.user).values({
    id: ownerId,
    name: "MailClient",
    email: `mailclient-${Date.now()}@example.com`,
    emailVerified: true,
    role: "client",
  });
  const pkg = await createPackage({
    name: `mail-${Date.now()}`,
    maxEvents: 5,
    maxGuestsPerEvent: 50,
    allowedTemplates: ["wedding-classic"],
    personalLinks: true,
    csvImport: true,
  });
  await getDb().update(schema.pkg).set({ maxEmailsPerDay: 3 }).where(eq(schema.pkg.id, pkg.id));
  await assignPackage(ownerId, pkg.id);
  const created = await createEvent({ ownerId, templateKey: "wedding-classic", title: "Mail test", locale: "en" });
  if (!created.ok) throw new Error("setup failed");
  eventId = created.event.id;
  await updateEvent({
    id: eventId,
    ownerId,
    content: { couple_names: "A & B", date: "2026-06-20", venue: "Hall" },
    rsvpEnabled: true,
  });
  if (!(await publishEvent(eventId, ownerId)).ok) throw new Error("publish failed");
});

const mk = async (name: string, email?: string, remind = false) => {
  const r = await addGuest(eventId, ownerId, { name, email, remindOptIn: remind });
  if (!r.ok || !r.guest) throw new Error("setup failed");
  return r.guest;
};

describe("email invitations", () => {
  it("is off without config and sends nothing", async () => {
    const g = await mk("Dummy Off", "off@example.com");
    expect(await sendInvitations(eventId, ownerId, [g.id], "https://app.test")).toEqual({ ok: false, error: "email_off" });
  });

  it("sends through a fake transport, marks sent, respects the daily limit", async () => {
    outbox.length = 0;
    const a = await mk("Dummy A", "a@example.com");
    const b = await mk("Dummy B", "b@example.com");
    const c = await mk("Dummy C", "c@example.com");
    const none = await mk("Dummy NoMail");
    const r = await sendInvitations(eventId, ownerId, [a.id, b.id, c.id, none.id], "https://app.test", { transport: fake });
    expect(r).toMatchObject({ ok: true, sent: 3, skipped: 1, limitReached: false });
    expect(outbox[0].text).toContain("https://app.test/g/");
    expect(outbox[0].text).not.toMatch(/<img|pixel/i);
    const status = await emailStatusByGuest(eventId, ownerId);
    expect(status.get(a.id)).toBe("sent");
    const d = await mk("Dummy D", "d@example.com");
    const over = await sendInvitations(eventId, ownerId, [d.id], "https://app.test", { transport: fake });
    expect(over).toMatchObject({ ok: true, sent: 0, limitReached: true });
  });

  it("records failures", async () => {
    const owner2 = `mail-client2-${Date.now()}`;
    await getDb().insert(schema.user).values({ id: owner2, name: "Mail2", email: `m2-${Date.now()}@example.com`, emailVerified: true, role: "client" });
    expect(owner2).toBeTruthy();
    const bad = async () => {
      throw new Error("smtp down");
    };
    const g = await mk("Dummy Fail", "fail@example.com");
    await getDb().delete(schema.emailSend).where(eq(schema.emailSend.ownerId, ownerId));
    const r = await sendInvitations(eventId, ownerId, [g.id], "https://app.test", { transport: bad });
    expect(r).toMatchObject({ ok: true, sent: 0, failed: 1 });
  });
});

describe("reminders", () => {
  it("is off without config", async () => {
    expect(await runReminders("https://app.test")).toEqual({ ran: false, reason: "email_off" });
  });

  it("reminds opted-in guests once a day and skips decliners", async () => {
    await getDb().delete(schema.emailSend).where(eq(schema.emailSend.ownerId, ownerId));
    await getDb().update(schema.guest).set({ remindOptIn: false }).where(eq(schema.guest.eventId, eventId));
    outbox.length = 0;
    const yes = await mk("Dummy Remind", "remind@example.com", true);
    const no = await mk("Dummy Decline", "decline@example.com", true);
    await submitRsvp(no.code, { status: "no" });
    const r1 = await runReminders("https://app.test", { transport: fake });
    expect(r1).toMatchObject({ ran: true, sent: 1 });
    expect(outbox.map((m) => m.to)).toEqual(["remind@example.com"]);
    const r2 = await runReminders("https://app.test", { transport: fake });
    expect(r2).toMatchObject({ ran: true, sent: 0 });
    expect(yes.id).toBeTruthy();
  });
});
