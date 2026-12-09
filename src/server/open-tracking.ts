import { randomUUID } from "node:crypto";

import { desc, eq, sql } from "drizzle-orm";

import { getDb, schema } from "./db";

/**
 * Link-preview and crawler user agents (plan section 6). Matching is
 * case-insensitive on distinctive substrings, so a normal browser never
 * matches. Bots must never count as an open.
 */
const BOT_PATTERNS = [
  "whatsapp",
  "telegrambot",
  "facebookexternalhit",
  "facebot",
  "slackbot",
  "twitterbot",
  "googlebot",
  "bingbot",
  "linkedinbot",
  "discordbot",
  "applebot",
  "duckduckbot",
  "baiduspider",
  "yandexbot",
  "pinterest",
  "redditbot",
  "skypeuripreview",
  "microsoftteams",
  "zoombot",
  "bot",
  "crawler",
  "spider",
  "preview",
  "curl",
  "wget",
  "python-requests",
  "headless",
];

/** True when the user agent belongs to a known preview bot or crawler. */
export function isBotUserAgent(userAgent: string | null): boolean {
  if (!userAgent) return false; // missing UA is not proof of a bot
  const ua = userAgent.toLowerCase();
  return BOT_PATTERNS.some((pattern) => ua.includes(pattern));
}

/**
 * Records an open for a resolved guest. Bot user agents are ignored.
 * Sets first_opened_at once, always refreshes last_opened_at, and
 * increments open_count. Never stores the user agent, IP, or any
 * fingerprint (plan section 6: no cookies, no fingerprinting, no IP
 * storage).
 */
export async function recordGuestOpen(
  guestId: string,
  userAgent: string | null,
): Promise<void> {
  if (isBotUserAgent(userAgent)) return;
  const now = new Date();
  const db = getDb();
  const updated = await db
    .update(schema.guest)
    .set({
      firstOpenedAt: sql`coalesce(${schema.guest.firstOpenedAt}, ${now})`,
      lastOpenedAt: now,
      openCount: sql`${schema.guest.openCount} + 1`,
    })
    .where(eq(schema.guest.id, guestId))
    .returning({ eventId: schema.guest.eventId });
  // Daily aggregate for the event chart (plan v0.3.0): day + count only.
  const eventId = updated[0]?.eventId;
  if (!eventId) return;
  const day = now.toISOString().slice(0, 10);
  await db
    .insert(schema.eventOpenDaily)
    .values({ id: randomUUID(), eventId, day, count: 1 })
    .onConflictDoUpdate({
      target: [schema.eventOpenDaily.eventId, schema.eventOpenDaily.day],
      set: { count: sql`${schema.eventOpenDaily.count} + 1` },
    });
}

export type DailyOpen = { day: string; count: number };

/** Daily open counts for an event, newest first. */
export async function getDailyOpens(
  eventId: string,
  days = 30,
): Promise<DailyOpen[]> {
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - days + 1);
  const sinceDay = since.toISOString().slice(0, 10);
  const rows = await getDb()
    .select({ day: schema.eventOpenDaily.day, count: schema.eventOpenDaily.count })
    .from(schema.eventOpenDaily)
    .where(
      sql`${schema.eventOpenDaily.eventId} = ${eventId} and ${schema.eventOpenDaily.day} >= ${sinceDay}`,
    )
    .orderBy(desc(schema.eventOpenDaily.day));
  return rows;
}
