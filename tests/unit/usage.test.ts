import { describe, expect, it } from "vitest";

import { usageLevel, worstLevel } from "@/lib/usage";

describe("usageLevel", () => {
  it("warns at 80% and is full at 100%", () => {
    expect(usageLevel(7, 10)).toBe("ok");
    expect(usageLevel(8, 10)).toBe("warn");
    expect(usageLevel(10, 10)).toBe("full");
    expect(usageLevel(12, 10)).toBe("full");
  });
  it("treats no limit as ok", () => {
    expect(usageLevel(999, null)).toBe("ok");
    expect(worstLevel(["ok", "warn"])).toBe("warn");
    expect(worstLevel(["warn", "full"])).toBe("full");
  });
});
