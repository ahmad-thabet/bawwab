import { describe, expect, it } from "vitest";

import { fmt, formatNumber, plural } from "../../src/i18n/format";

describe("i18n format helpers", () => {
  it("fills placeholders and blanks unknown ones", () => {
    expect(fmt("Hi {name}{x}", { name: "Sam" })).toBe("Hi Sam");
  });

  it("uses Western digits in both languages", () => {
    expect(formatNumber(1234, "en")).toMatch(/1.?234/);
    expect(formatNumber(1234, "ar")).toMatch(/1.?234/);
  });

  it("picks Arabic plural categories", () => {
    const forms = { zero: "z {n}", one: "o", two: "t", few: "f {n}", many: "m {n}", other: "x {n}" };
    expect(plural(forms, 0, "ar")).toBe("z 0");
    expect(plural(forms, 2, "ar")).toBe("t");
    expect(plural(forms, 5, "ar")).toBe("f 5");
    expect(plural(forms, 11, "ar")).toBe("m 11");
    expect(plural(forms, 100, "ar")).toBe("x 100");
  });

  it("falls back to other and passes extra values", () => {
    expect(plural({ other: "{n} of {days}" }, 3, "en", { days: 30 })).toBe("3 of 30");
  });
});
