import { randomUUID } from "node:crypto";

import { and, eq, gte, inArray, isNull, or, gt } from "drizzle-orm";

import { shareMessage } from "@/lib/share";

import { getDb, schema } from "../db";
import { isEmailConfigured, sendEmail, type EmailTransport } from "../email";
import { consumeRateLimit } from "../rate-limit";
import { getEvent } from "./events";
import { getEffectivePackage, isAdminUser } from "./packages";

/** Email stays off until the operator sets EMAIL_FROM and a provider. */
export function emailEnabled(): boolean {
  return isEmailConfigured();
}

const ADMIN_DAILY = 500;
/** At most this many send batches per client per minute. */
const BATCH_PER_MINUTE = 6;

function startOfUtcDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

async function sentToday(ownerId: string, now: Date): Promise<number> {
  const rows = await getDb()
    .select({ id: schema.emailSend.id })
    .from(schema.emailSend)
    .where(and(eq(schema.emailSend.ownerId, ownerId), gte(schema.emailSend.createdAt, startOfUtcDay(now))));
  return rows.length;
}

async function dailyLimit(ownerId: string): Promise<number> {
  if (await isAdminUser(ownerId)) return ADMIN_DAILY;
  const effective = await getEffectivePackage(ownerId);
  return effective?.pkg.maxEmailsPerDay ?? 0;
}

type GuestRow = typeof schema.guest.$inferSelect;
type EventRow = typeof schema.event.$inferSelect;

async function sendOne(
  event: EventRow,
  guest: GuestRow,
  kind: "invite" | "reminder",
  appUrl: string,
  transport?: EmailTransport,
): Promise<"sent" | "failed"> {
  const locale = event.locale === "ar" ? "ar" : "en";
  const text = shareMessage(locale, {
    template: locale === "ar" ? event.messageAr : event.messageEn,
    guestName: guest.name,
    eventTitle: event.title,
    link: `${appUrl}/g/${guest.code}`,
  });
  let status: "sent" | "failed" = "sent";
  try {
    const r = await sendEmail(
      { to: guest.email as string, subject: kind === "reminder" ? `Reminder: ${event.title}` : event.title, text },
      transport,
    );
    if (!r.sent) status = "failed";
  } catch {
    // Never log the address or the message.
    status = "failed";
  }
  await getDb().insert(schema.emailSend).values({ id: randomUUID(), ownerId: event.ownerId, guestId: guest.id, kind, status });
  if (status === "sent" && kind === "invite") {
    await getDb().update(schema.guest).set({ sentAt: new Date() }).where(and(eq(schema.guest.id, guest.id), isNull(schema.guest.sentAt)));
  }
  return status;
}

export type SendInvitesResult =
  | { ok: true; sent: number; failed: number; skipped: number; limitReached: boolean }
  | { ok: false; error: "email_off" | "not_found" | "rate_limited" };

/** Emails invitations to the chosen guests who have an address. */
export async function sendInvitations(
  eventId: string,
  ownerId: string,
  guestIds: string[],
  appUrl: string,
  opts: { transport?: EmailTransport; now?: Date } = {},
): Promise<SendInvitesResult> {
  if (!opts.transport && !emailEnabled()) return { ok: false, error: "email_off" };
  const event = await getEvent(eventId, ownerId);
  if (!event) return { ok: false, error: "not_found" };
  const now = opts.now ?? new Date();
  const rl = await consumeRateLimit(`email-batch:${ownerId}`, 60, BATCH_PER_MINUTE, now.getTime());
  if (!rl.allowed) return { ok: false, error: "rate_limited" };
  const guests = guestIds.length
    ? await getDb()
        .select()
        .from(schema.guest)
        .where(and(eq(schema.guest.eventId, eventId), inArray(schema.guest.id, guestIds)))
    : [];
  const eligible = guests.filter((g) => g.email && !g.revokedAt);
  let remaining = Math.max(0, (await dailyLimit(ownerId)) - (await sentToday(ownerId, now)));
  let sent = 0;
  let failed = 0;
  let limitReached = false;
  for (const g of eligible) {
    if (remaining <= 0) {
      limitReached = true;
      break;
    }
    remaining--;
    if ((await sendOne(event, g, "invite", appUrl, opts.transport)) === "sent") sent++;
    else failed++;
  }
  return { ok: true, sent, failed, skipped: guests.length - eligible.length, limitReached };
}

/** Latest send status per guest of one event (owner-checked). */
export async function emailStatusByGuest(eventId: string, ownerId: string): Promise<Map<string, "sent" | "failed">> {
  const map = new Map<string, "sent" | "failed">();
  if (!(await getEvent(eventId, ownerId))) return map;
  const rows = await getDb()
    .select({ guestId: schema.emailSend.guestId, status: schema.emailSend.status, at: schema.emailSend.createdAt })
    .from(schema.emailSend)
    .innerJoin(schema.guest, eq(schema.emailSend.guestId, schema.guest.id))
    .where(eq(schema.guest.eventId, eventId));
  rows.sort((a, b) => a.at.getTime() - b.at.getTime());
  for (const r of rows) map.set(r.guestId, r.status);
  return map;
}

export type ReminderRun =
  | { ran: false; reason: "email_off" }
  | { ran: true; sent: number; failed: number; skipped: number };

/**
 * Daily reminder run. Reminds only opted-in guests of published events with
 * RSVP on, whose deadline has not passed, who have not declined, and who were
 * not already emailed a reminder today. Honors each client's daily limit.
 */
export async function runReminders(
  appUrl: string,
  opts: { transport?: EmailTransport; now?: Date } = {},
): Promise<ReminderRun> {
  if (!opts.transport && !emailEnabled()) return { ran: false, reason: "email_off" };
  const now = opts.now ?? new Date();
  const db = getDb();
  const rows = await db
    .select({ guest: schema.guest, event: schema.event })
    .from(schema.guest)
    .innerJoin(schema.event, eq(schema.guest.eventId, schema.event.id))
    .where(
      and(
        eq(schema.guest.remindOptIn, true),
        isNull(schema.guest.revokedAt),
        eq(schema.event.status, "published"),
        eq(schema.event.rsvpEnabled, true),
        or(isNull(schema.event.rsvpDeadline), gt(schema.event.rsvpDeadline, now)),
      ),
    )
    .limit(2000);
  const rsvps = rows.length
    ? await db
        .select({ guestId: schema.rsvpResponse.guestId, status: schema.rsvpResponse.status })
        .from(schema.rsvpResponse)
        .where(inArray(schema.rsvpResponse.guestId, rows.map((r) => r.guest.id)))
    : [];
  const declined = new Set(rsvps.filter((r) => r.status === "no").map((r) => r.guestId));
  const todays = await db
    .select({ guestId: schema.emailSend.guestId })
    .from(schema.emailSend)
    .where(and(eq(schema.emailSend.kind, "reminder"), gte(schema.emailSend.createdAt, startOfUtcDay(now))));
  const already = new Set(todays.map((r) => r.guestId));
  const left = new Map<string, number>();
  let sent = 0;
  let failed = 0;
  let skipped = 0;
  for (const { guest, event } of rows) {
    if (!guest.email || declined.has(guest.id) || already.has(guest.id)) {
      skipped++;
      continue;
    }
    if (!left.has(event.ownerId)) {
      left.set(event.ownerId, Math.max(0, (await dailyLimit(event.ownerId)) - (await sentToday(event.ownerId, now))));
    }
    const n = left.get(event.ownerId) as number;
    if (n <= 0) {
      skipped++;
      continue;
    }
    left.set(event.ownerId, n - 1);
    if ((await sendOne(event, guest, "reminder", appUrl, opts.transport)) === "sent") sent++;
    else failed++;
  }
  return { ran: true, sent, failed, skipped };
}
