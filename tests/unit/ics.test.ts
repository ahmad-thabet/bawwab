import { describe, expect, it } from "vitest";

import { buildIcs, isValidTimeZone, zonedToUtc, zoneLabel } from "@/lib/ics";

const now = new Date("2026-01-01T00:00:00Z");

describe("time zones", () => {
  it("validates IANA names", () => {
    expect(isValidTimeZone("Asia/Hebron")).toBe(true);
    expect(isValidTimeZone("Mars/Base")).toBe(false);
  });

  it("converts wall time to UTC, DST included", () => {
    expect(zonedToUtc("2026-07-10", "18:30", "America/New_York").toISOString()).toBe("2026-07-10T22:30:00.000Z");
    expect(zonedToUtc("2026-01-10", "18:30", "America/New_York").toISOString()).toBe("2026-01-10T23:30:00.000Z");
    expect(zonedToUtc("2026-01-10", "00:30", "Asia/Tokyo").toISOString()).toBe("2026-01-09T15:30:00.000Z");
  });

  it("labels the zone", () => {
    expect(zoneLabel("2026-07-10", "18:30", "America/New_York", "en")).toContain("18:30");
  });
});

describe("buildIcs", () => {
  it("writes UTC times when a zone is set", () => {
    const ics = buildIcs({ uid: "a@b", title: "Wedding, big", date: "2026-07-10", time: "18:30", timeZone: "America/New_York", venue: "Hall; 1", now });
    expect(ics).toContain("DTSTART:20260710T223000Z");
    expect(ics).toContain("DTEND:20260711T013000Z");
    expect(ics).toContain("SUMMARY:Wedding\\, big");
    expect(ics).toContain("LOCATION:Hall\\; 1");
    expect(ics.endsWith("\r\n")).toBe(true);
  });

  it("writes floating time without a zone", () => {
    const ics = buildIcs({ uid: "a@b", title: "T", date: "2026-07-10", time: "18:30", now });
    expect(ics).toContain("DTSTART:20260710T183000\r\n");
  });

  it("writes an all-day event without a time", () => {
    const ics = buildIcs({ uid: "a@b", title: "T", date: "2026-12-31", now });
    expect(ics).toContain("DTSTART;VALUE=DATE:20261231");
    expect(ics).toContain("DTEND;VALUE=DATE:20270101");
  });

  it("folds long lines", () => {
    const ics = buildIcs({ uid: "a@b", title: "x".repeat(200), date: "2026-07-10", now });
    for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  });

  it("preserves a long Arabic title with emoji across UTF-8 line folds", () => {
    const title = "مناسبة تجريبية 🎉".repeat(18);
    const ics = buildIcs({ uid: "fixture@bawwab", title, date: "2027-01-20", now });
    for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    const transmitted = Buffer.from(ics, "utf8").toString("utf8");
    expect(transmitted.replaceAll("\r\n ", "")).toContain(`SUMMARY:${title}`);
  });

});
