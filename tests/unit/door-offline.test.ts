import { describe, expect, it } from "vitest";

import { applySynced, checkInLocal, isExpired, lookupLocal, rejectSynced, recordOfflineSync, type DoorCache } from "@/lib/door-offline";

const base = (): DoorCache => ({
  guests: [
    { code: "AAA", name: "Dummy A", group: "G", expected: 2, checkedIn: null },
    { code: "BBB", name: "Dummy B", group: null, expected: 1, checkedIn: { at: "2026-01-01T10:00:00.000Z", arrived: 1 } },
  ],
  expiresAt: "2026-01-03T00:00:00.000Z",
  savedAt: "2026-01-01T08:00:00.000Z",
  queue: [],
});

describe("door offline cache", () => {
  it("looks up valid, duplicate and unknown codes", () => {
    expect(lookupLocal(base(), "AAA").kind).toBe("ok");
    expect(lookupLocal(base(), "BBB").kind).toBe("duplicate");
    expect(lookupLocal(base(), "ZZZ").kind).toBe("invalid");
  });

  it("checks in once and queues it; a second scan is a duplicate", () => {
    const first = checkInLocal(base(), "AAA", 2, "2026-01-01T11:00:00.000Z");
    expect(first.result.kind).toBe("checked_in");
    expect(first.cache.queue).toHaveLength(1);
    const second = checkInLocal(first.cache, "AAA", 5, "2026-01-01T11:05:00.000Z");
    expect(second.result.kind).toBe("duplicate");
    expect(second.cache.queue).toHaveLength(1);
  });

  it("server time wins after sync (first check-in on another phone)", () => {
    const local = checkInLocal(base(), "AAA", 2, "2026-01-01T11:00:00.000Z").cache;
    const synced = applySynced(local, "AAA", { at: "2026-01-01T10:30:00.000Z", arrived: 1 });
    expect(synced.queue).toHaveLength(0);
    expect(synced.guests[0].checkedIn).toEqual({ at: "2026-01-01T10:30:00.000Z", arrived: 1 });
  });

  it("expires with the door link", () => {
    expect(isExpired(base(), new Date("2026-01-02T00:00:00Z"))).toBe(false);
    expect(isExpired(base(), new Date("2026-01-03T00:00:01Z"))).toBe(true);
  });

  it("removes a stale guest from local lookup and preserves the review count", () => {
    const local = checkInLocal(base(), "AAA", 2, "2026-01-01T11:00:00.000Z").cache;
    const reviewed = rejectSynced(local, "AAA");
    expect(lookupLocal(reviewed, "AAA").kind).toBe("invalid");
    expect(reviewed.queue).toHaveLength(0);
    expect(reviewed.reviewCount).toBe(1);
    expect(rejectSynced(reviewed, "AAA")).toEqual(reviewed);
  });


  it("timestamps only completed sends without a pending queue", () => {
    const now = new Date("2026-01-01T11:00:00.000Z");
    const initial = base();
    const queued = checkInLocal(initial, "AAA", 1, now.toISOString()).cache;
    expect(recordOfflineSync(initial, false, now)).toBe(initial);
    expect(recordOfflineSync(queued, true, now)).toBe(queued);
    const accepted = applySynced(queued, "AAA", { at: now.toISOString(), arrived: 1 });
    expect(recordOfflineSync(accepted, false, now)).toBe(accepted);
    expect(recordOfflineSync(accepted, true, now).lastSyncedAt).toBe(now.toISOString());
  });

});
