/** Pure offline logic for door mode (plan v0.10.0 item 4). Storage lives in the component. */

export type CachedGuest = {
  code: string;
  name: string;
  group: string | null;
  expected: number;
  checkedIn: { at: string; arrived: number } | null;
};

export type QueueItem = { code: string; arrived: number; at: string };

export type DoorCache = {
  guests: CachedGuest[];
  expiresAt: string;
  savedAt: string;
  queue: QueueItem[];
  reviewCount?: number;
  lastSyncedAt?: string;
};

export type LocalResult =
  | { kind: "ok"; guest: CachedGuest }
  | { kind: "duplicate" | "checked_in"; guest: CachedGuest; at: string; arrived: number }
  | { kind: "invalid" };

export const storageKey = (token: string) => `bawwab-door:${token}`;

/** The saved list is dropped once the door link has expired (event date plus a day). */
export function isExpired(cache: DoorCache, now = new Date()): boolean {
  return new Date(cache.expiresAt).getTime() <= now.getTime();
}

export function lookupLocal(cache: DoorCache, code: string): LocalResult {
  const guest = cache.guests.find((g) => g.code === code.trim());
  if (!guest) return { kind: "invalid" };
  if (guest.checkedIn) return { kind: "duplicate", guest, at: guest.checkedIn.at, arrived: guest.checkedIn.arrived };
  return { kind: "ok", guest };
}

/** Checks a guest in locally and queues it. A guest already checked in stays as is. */
export function checkInLocal(cache: DoorCache, code: string, arrived: number, at: string): { cache: DoorCache; result: LocalResult } {
  const found = lookupLocal(cache, code);
  if (found.kind !== "ok") return { cache, result: found };
  const count = Math.min(100, Math.max(1, Math.floor(arrived)));
  const guests = cache.guests.map((g) => (g.code === found.guest.code ? { ...g, checkedIn: { at, arrived: count } } : g));
  const next: DoorCache = { ...cache, guests, queue: [...cache.queue, { code: found.guest.code, arrived: count, at }] };
  return { cache: next, result: { kind: "checked_in", guest: { ...found.guest, checkedIn: { at, arrived: count } }, at, arrived: count } };
}

/**
 * Applies the server's answer for a queued item. The server keeps the first
 * check-in, so its time and count replace ours; the item leaves the queue.
 */
export function applySynced(cache: DoorCache, code: string, server: { at: string; arrived: number } | null): DoorCache {
  const guests = server
    ? cache.guests.map((g) => (g.code === code ? { ...g, checkedIn: { at: server.at, arrived: server.arrived } } : g))
    : cache.guests;
  return { ...cache, guests, queue: cache.queue.filter((q) => q.code !== code) };
}

/** A rejected queued check-in was never committed. Remove its stale guest record. */
export function rejectSynced(cache: DoorCache, code: string): DoorCache {
  if (!cache.queue.some((item) => item.code === code)) return cache;
  return {
    ...cache,
    guests: cache.guests.filter((guest) => guest.code !== code),
    queue: cache.queue.filter((item) => item.code !== code),
    reviewCount: (cache.reviewCount ?? 0) + 1,
  };
}

/** Record a time only when an actual queued send completed without pending work or rejection. */
export function recordOfflineSync(cache: DoorCache, complete: boolean, now = new Date()): DoorCache {
  if (!complete || cache.queue.length) return cache;
  return { ...cache, lastSyncedAt: now.toISOString() };
}
