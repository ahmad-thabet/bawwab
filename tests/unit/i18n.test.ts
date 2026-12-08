import { describe, expect, it } from "vitest";

import ar from "@/i18n/messages/ar.json";
import en from "@/i18n/messages/en.json";
import { getMessages, isRtl, locales } from "@/i18n";

function keys(obj: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([key, value]) =>
    value !== null && typeof value === "object"
      ? keys(value as Record<string, unknown>, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

describe("i18n messages", () => {
  it("ships English and Arabic", () => {
    expect(locales).toEqual(["en", "ar"]);
  });

  it("keeps en and ar keys in parity", () => {
    expect(keys(ar).sort()).toEqual(keys(en).sort());
  });

  it("marks Arabic as RTL", () => {
    expect(isRtl("ar")).toBe(true);
    expect(isRtl("en")).toBe(false);
  });

  it("falls back to English for the default locale", () => {
    expect(getMessages("en").appName).toBe("Bawwab");
  });
});
