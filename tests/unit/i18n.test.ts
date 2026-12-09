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

  // CLDR plural categories differ per language (Arabic has six, English two),
  // so a plural group is compared by its path, and must carry `other`.
  const PLURAL = /\.(zero|one|two|few|many|other)$/;
  const normalized = (obj: Record<string, unknown>) =>
    [...new Set(keys(obj).map((k) => k.replace(PLURAL, ".#plural")))].sort();

  it("keeps en and ar keys in parity", () => {
    expect(normalized(ar)).toEqual(normalized(en));
  });

  it("gives every plural group an `other` form in both languages", () => {
    for (const dict of [en, ar]) {
      const all = keys(dict);
      for (const key of all.filter((k) => PLURAL.test(k))) {
        expect(all).toContain(key.replace(PLURAL, ".other"));
      }
    }
  });

  it("marks Arabic as RTL", () => {
    expect(isRtl("ar")).toBe(true);
    expect(isRtl("en")).toBe(false);
  });

  it("falls back to English for the default locale", () => {
    expect(getMessages("en").appName).toBe("Bawwab");
  });
});
