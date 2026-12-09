import { describe, expect, it } from "vitest";

import { escapeCsvCell, parseGuestCsv, parseGuestList, sanitizeCell } from "@/server/csv";

describe("sanitizeCell", () => {
  it("strips spreadsheet formula triggers", () => {
    expect(sanitizeCell("=SUM(A1)")).toBe("SUM(A1)");
    expect(sanitizeCell("+cmd")).toBe("cmd");
    expect(sanitizeCell("-10")).toBe("10");
    expect(sanitizeCell("@mention")).toBe("mention");
    expect(sanitizeCell("  Ahmad ")).toBe("Ahmad");
  });
});

describe("parseGuestCsv", () => {
  it("parses header + rows with group and notes", () => {
    const { rows, errors } = parseGuestCsv(
      "name,group,notes\nAhmad,Family,plus one\nSara,Friends,",
    );
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      { name: "Ahmad", group: "Family", notes: "plus one" },
      { name: "Sara", group: "Friends", notes: undefined },
    ]);
  });

  it("works without a header", () => {
    const { rows } = parseGuestCsv("Ahmad\nSara,Friends");
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual({ name: "Sara", group: "Friends", notes: undefined });
  });

  it("handles Arabic names, BOM and quoted commas", () => {
    const { rows, errors } = parseGuestCsv(
      "\uFEFFname,notes\n\"أحمد، الثابت\",ضيف\nليلى,",
    );
    expect(errors).toEqual([]);
    expect(rows[0].name).toBe("أحمد، الثابت");
    expect(rows[1].name).toBe("ليلى");
  });

  it("caps at 500 rows", () => {
    const big = Array.from({ length: 600 }, (_, i) => `Guest ${i}`).join("\n");
    const { rows, errors } = parseGuestCsv(big);
    expect(rows).toHaveLength(500);
    expect(errors[0]).toMatch(/500 rows/);
  });

  it("reports lines without a name", () => {
    const { errors } = parseGuestCsv("Ahmad\n,onlygroup");
    expect(errors).toHaveLength(1);
  });
});

describe("parseGuestList", () => {
  it("splits lines and sanitizes", () => {
    expect(parseGuestList("Ahmad\n\n=HACK\nSara")).toEqual([
      { name: "Ahmad" },
      { name: "HACK" },
      { name: "Sara" },
    ]);
  });
});

describe("escapeCsvCell", () => {
  it.each(["=1+1", "+1", "-1", "@SUM(A1)", "\tcmd", "\rcmd"])(
    "prefixes a quote on %j",
    (value) => {
      expect(escapeCsvCell(value)).toBe(`"'${value}"`);
    },
  );

  it("quotes plain values and doubles inner quotes", () => {
    expect(escapeCsvCell('Guest "One"')).toBe('"Guest ""One"""');
    expect(escapeCsvCell("ضيف أول")).toBe('"ضيف أول"');
  });
});
