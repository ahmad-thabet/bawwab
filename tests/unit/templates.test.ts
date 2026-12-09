import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { contentSchemaFor, validateContent } from "@/templates/content-schema";
import { validateManifest } from "@/templates/manifest-schema";
import { getTemplate, listTemplates } from "@/templates";

const wedding = getTemplate("wedding-classic")!;

describe("template registry", () => {
  it("registers wedding-classic", () => {
    expect(listTemplates().map((t) => t.manifest.key)).toContain(
      "wedding-classic",
    );
  });

  it("registers the v0.3.0 templates with localized names", () => {
    const keys = listTemplates().map((t) => t.manifest.key);
    for (const key of ["graduation-party", "engagement-elegance", "corporate-event"]) {
      expect(keys).toContain(key);
      const t = getTemplate(key)!;
      expect(t.manifest.name.en.length).toBeGreaterThan(0);
      expect(t.manifest.name.ar.length).toBeGreaterThan(0);
      expect(t.manifest.supportsRtl).toBe(true);
      for (const field of t.manifest.fields) {
        expect(field.label.en.length).toBeGreaterThan(0);
        expect(field.label.ar.length).toBeGreaterThan(0);
      }
    }
  });

  it("rejects manifests with duplicate field ids", () => {
    expect(() =>
      validateManifest({
        ...wedding.manifest,
        fields: [wedding.manifest.fields[0], wedding.manifest.fields[0]],
      }),
    ).toThrowError(/duplicate field id/);
  });

  it("rejects select fields without values", () => {
    expect(() =>
      validateManifest({
        ...wedding.manifest,
        fields: [
          {
            id: "choice",
            type: "select",
            label: { en: "Choice", ar: "اختيار" },
          },
        ],
      }),
    ).toThrowError(/constraints\.values/);
  });
});

describe("generated content schema", () => {
  const valid = {
    couple_names: "Layla & Omar",
    date: "2026-06-20",
    time: "18:30",
    venue: "Grand Hall, Ramallah",
    message: "Together with their families",
    accent_color: "#8c6d4f",
  };

  it("accepts valid content and strips unknown keys", () => {
    const parsed = validateContent(wedding.manifest, { ...valid, hack: "x" });
    expect(parsed.couple_names).toBe("Layla & Omar");
    expect("hack" in parsed).toBe(false);
  });

  it("rejects missing required fields", () => {
    expect(() =>
      validateContent(wedding.manifest, { ...valid, couple_names: "" }),
    ).toThrow();
    const noVenue = Object.fromEntries(
      Object.entries(valid).filter(([key]) => key !== "venue"),
    );
    expect(() => validateContent(wedding.manifest, noVenue)).toThrow();
  });

  it("rejects invalid date, time and color formats", () => {
    const schema = contentSchemaFor(wedding.manifest);
    expect(() => schema.parse({ ...valid, date: "20/06/2026" })).toThrow();
    expect(() => schema.parse({ ...valid, time: "25:00" })).toThrow();
    expect(() =>
      schema.parse({ ...valid, accent_color: "red" }),
    ).toThrow();
  });

  it("rejects over-long fields", () => {
    expect(() =>
      validateContent(wedding.manifest, {
        ...valid,
        couple_names: "x".repeat(121),
      }),
    ).toThrow();
  });
});

describe("template rendering", () => {
  const content = {
    couple_names: "Layla & Omar",
    date: "2026-06-20",
    venue: "Grand Hall",
  };

  it("renders a greeting with guestName and a neutral heading without", () => {
    const withGuest = renderToStaticMarkup(
      createElement(wedding.Component, {
        content,
        guestName: "Mr. Frank",
        locale: "en",
      }),
    );
    expect(withGuest).toContain("Hello Mr. Frank");
    const without = renderToStaticMarkup(
      createElement(wedding.Component, { content, locale: "en" }),
    );
    expect(without).toContain("You are invited");
    expect(without).not.toContain("Hello");
  });

  it("renders RTL Arabic", () => {
    const html = renderToStaticMarkup(
      createElement(wedding.Component, {
        content,
        guestName: "أحمد",
        locale: "ar",
      }),
    );
    expect(html).toContain('dir="rtl"');
    expect(html).toContain("مرحباً أحمد");
  });

  it("renders each v0.3.0 template in both locales", () => {
    const cases: [string, Record<string, string>, string, string][] = [
      [
        "graduation-party",
        { graduate_name: "Sara", date: "2026-06-15", venue: "Birzeit Hall" },
        "Sara",
        "حفلة تخرج",
      ],
      [
        "engagement-elegance",
        { couple_names: "Layla & Omar", date: "2026-05-01", venue: "Grand Hall" },
        "Layla &amp; Omar",
        "دعوة خطوبة",
      ],
      [
        "corporate-event",
        { event_title: "Annual Meetup", date: "2026-04-10", venue: "HQ" },
        "Annual Meetup",
        "أنت مدعو",
      ],
    ];
    for (const [key, c, enExpected, arExpected] of cases) {
      const t = getTemplate(key)!;
      const en = renderToStaticMarkup(
        createElement(t.Component, { content: c, locale: "en" }),
      );
      expect(en).toContain(enExpected);
      const ar = renderToStaticMarkup(
        createElement(t.Component, { content: c, locale: "ar" }),
      );
      expect(ar).toContain('dir="rtl"');
      expect(ar).toContain(arExpected);
    }
  });
});

describe("content schema: select fields", () => {
  it("validates manifests with select fields (regression: enum has no .max)", async () => {
    const { validateContent } = await import("@/templates/content-schema");
    const t = getTemplate("birthday-fun")!;
    const content = validateContent(t.manifest, {
      celebrant_name: "Lina",
      age: "other",
      date: "2026-07-15",
      venue: "Ramallah",
      message: "",
      accent_color: "#d6495b",
    });
    expect(content.age).toBe("other");
  });

  it("rejects values outside the select list", async () => {
    const { validateContent } = await import("@/templates/content-schema");
    const t = getTemplate("birthday-fun")!;
    expect(() =>
      validateContent(t.manifest, {
        celebrant_name: "Lina",
        age: "not-an-option",
        date: "2026-07-15",
        venue: "Ramallah",
      }),
    ).toThrow();
  });
});
