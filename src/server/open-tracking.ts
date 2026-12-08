import { eq, sql } from "drizzle-orm";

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
  await getDb()
    .update(schema.guest)
    .set({
      firstOpenedAt: sql`coalesce(${schema.guest.firstOpenedAt}, ${now})`,
      lastOpenedAt: now,
      openCount: sql`${schema.guest.openCount} + 1`,
    })
    .where(eq(schema.guest.id, guestId));
}
