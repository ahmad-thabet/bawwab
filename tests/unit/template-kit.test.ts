import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { validateContent } from "@/templates/content-schema";
import { listTemplates } from "@/templates";

const NEW_KEYS = ["baby-shower", "anniversary", "eid-gathering"];
const MAX_HTML_BYTES = 20_000;

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => {
    const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrastWithWhite = (hex: string) => 1.05 / (luminance(hex) + 0.05);

describe("template contributor checks (every template)", () => {
  for (const t of listTemplates()) {
    const { manifest } = t;
    describe(manifest.key, () => {
      it("has Arabic for the name and every label", () => {
        expect(manifest.name.ar.trim()).not.toBe("");
        for (const f of manifest.fields) expect(f.label.ar.trim(), f.id).not.toBe("");
      });

      it("records a license note for its assets", () => {
        expect(manifest.license.trim().length).toBeGreaterThanOrEqual(10);
      });

      it("has valid sample content in both languages and renders RTL Arabic", () => {
        for (const locale of ["en", "ar"] as const) {
          const sample = manifest.sample[locale];
          expect(() => validateContent(manifest, sample)).not.toThrow();
          const html = renderToStaticMarkup(createElement(t.Component, { content: sample, locale }));
          expect(html).toContain(locale === "ar" ? 'dir="rtl"' : 'dir="ltr"');
        }
        expect(manifest.sample.ar).not.toEqual(manifest.sample.en);
      });
    });
  }
});

describe("new templates", () => {
  for (const key of NEW_KEYS) {
    const t = listTemplates().find((x) => x.manifest.key === key);
    it(`${key} is registered, light enough and readable`, () => {
      expect(t).toBeDefined();
      if (!t) return;
      for (const locale of ["en", "ar"] as const) {
        const html = renderToStaticMarkup(createElement(t.Component, { content: t.manifest.sample[locale], locale }));
        expect(html.length).toBeLessThan(MAX_HTML_BYTES);
        expect(html).not.toMatch(/<img|https?:\/\//);
      }
      const accent = t.manifest.fields.find((f) => f.id === "accent_color")?.default ?? "";
      // White text sits on the accent band: WCAG AA for normal text.
      expect(contrastWithWhite(accent)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
