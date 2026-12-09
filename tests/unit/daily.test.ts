import { describe, expect, it } from "vitest";

import { fillDays } from "@/lib/daily";

describe("fillDays", () => {
  it("returns oldest-to-newest with zeros for missing days", () => {
    const today = new Date().toISOString().slice(0, 10);
    const series = fillDays([{ day: today, count: 3 }], 7);
    expect(series).toHaveLength(7);
    expect(series[6]).toEqual({ day: today, count: 3 });
    expect(series[5]).toEqual({ day: series[5].day, count: 0 });
    expect(series[0].day < series[6].day).toBe(true);
  });
});
