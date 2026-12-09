import { describe, expect, it } from "vitest";

import { normalizePhone, parseGuestCsv } from "@/server/csv";
import { checkMessageTemplate, shareMessage, whatsappShareUrl } from "@/lib/share";

describe("message templates", () => {
  it("accepts known placeholders and requires the link", () => {
    expect(checkMessageTemplate("{greeting} come: {link}")).toBe("ok");
    expect(checkMessageTemplate("{greeting} come")).toBe("missing_link");
    expect(checkMessageTemplate("{name} {link}")).toBe("unknown_placeholder");
    expect(checkMessageTemplate("{link}" + "x".repeat(1001))).toBe("too_long");
  });

  it("fills the placeholders and keeps the default text", () => {
    const input = { guestName: "Sara Example", eventTitle: "Party", link: "https://x.test/g/1" };
    expect(shareMessage("en", { ...input, template: "{greeting} {event} {link}" })).toBe(
      "Hi Sara Example! Party https://x.test/g/1",
    );
    expect(shareMessage("en", input)).toBe(
      "Hi Sara Example! You're invited to Party. Here is your personal invitation link: https://x.test/g/1",
    );
    expect(shareMessage("ar", input)).toContain("أهلاً Sara Example!");
  });

  it("does not expand placeholders inside a guest name", () => {
    expect(shareMessage("en", { guestName: "{link}", eventTitle: "P", link: "L", template: "{greeting} {link}" })).toBe(
      "Hi {link}! L",
    );
  });

  it("builds wa.me links with and without a number", () => {
    expect(whatsappShareUrl("a b", "15550100123")).toBe("https://wa.me/15550100123?text=a%20b");
    expect(whatsappShareUrl("a")).toBe("https://wa.me/?text=a");
  });
});

describe("phone numbers", () => {
  it("keeps digits and rejects short or long numbers", () => {
    expect(normalizePhone("+1 (555) 010-0123")).toBe("15550100123");
    expect(normalizePhone("0015550100123")).toBe("15550100123");
    expect(normalizePhone("123")).toBeUndefined();
    expect(normalizePhone("1".repeat(16))).toBeUndefined();
    expect(normalizePhone(undefined)).toBeUndefined();
  });

  it("reads a phone column from CSV", () => {
    const { rows } = parseGuestCsv("name,group,notes,phone\nSara,A,,+1 555 010 0123\nOmar,,,\n");
    expect(rows[0].phone).toBe("15550100123");
    expect(rows[1].phone).toBeUndefined();
  });
});
