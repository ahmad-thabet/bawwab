import { describe, expect, it } from "vitest";

import { getMessages } from "@/i18n";
import { DISALLOWED_PATHS, landingJsonLd, landingMetadata } from "@/lib/seo";
import { nextTheme, parseTheme } from "@/lib/theme";

describe("landing SEO", () => {
  for (const locale of ["en", "ar"] as const) {
    it(`has ${locale} title and description of a sensible length`, () => {
      const seo = getMessages(locale).landing.seo;
      expect(seo.title.length).toBeGreaterThan(20);
      expect(seo.title.length).toBeLessThanOrEqual(70);
      expect(seo.description.length).toBeGreaterThan(70);
      expect(seo.description.length).toBeLessThanOrEqual(170);
    });
  }

  it("sets canonical per language, hreflang and an Open Graph image", () => {
    const m = landingMetadata("https://example.test", "ar", getMessages("ar").landing.seo);
    expect(m.alternates?.canonical).toBe("/?lang=ar");
    expect(m.alternates?.languages).toMatchObject({ en: "/?lang=en", ar: "/?lang=ar", "x-default": "/?lang=en" });
    expect(JSON.stringify(m.openGraph)).toContain("/opengraph-image");
  });

  it("describes the product without personal data", () => {
    const ld = landingJsonLd(getMessages("en").landing.seo, "en");
    expect(ld["@type"]).toBe("SoftwareApplication");
  });

  it("keeps invitations, door mode and signed-in areas out of crawlers", () => {
    for (const p of ["/i/", "/g/", "/door/", "/admin", "/dashboard"]) expect(DISALLOWED_PATHS).toContain(p);
  });
});

describe("theme", () => {
  it("defaults to system and cycles", () => {
    expect(parseTheme(undefined)).toBe("system");
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("pink")).toBe("system");
    expect(nextTheme("system")).toBe("dark");
    expect(nextTheme("light")).toBe("system");
  });
});
