import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { Landing } from "@/components/landing";
import { getMessages } from "@/i18n";
import { listTemplates } from "@/templates";

/**
 * v0.12.0 page-weight budgets (docs/performance.md). They guard the HTML a
 * visitor downloads: no images, no remote assets, and a size ceiling.
 */
const LANDING_MAX_BYTES = 60_000;
const INVITATION_MAX_BYTES = 20_000;

describe("page weight budgets", () => {
  for (const locale of ["en", "ar"] as const) {
    it(`landing HTML (${locale}) is under budget and loads nothing remote`, () => {
      const html = renderToStaticMarkup(createElement(Landing, { locale, messages: getMessages(locale), signupOpen: true }));
      expect(Buffer.byteLength(html)).toBeLessThan(LANDING_MAX_BYTES);
      expect(html).not.toMatch(/<img|<script src|https?:\/\/(?!github\.com)/);
    });
  }

  for (const t of listTemplates()) {
    it(`${t.manifest.key} invitation HTML is under budget`, () => {
      for (const locale of ["en", "ar"] as const) {
        const html = renderToStaticMarkup(createElement(t.Component, { content: t.manifest.sample[locale], locale }));
        expect(Buffer.byteLength(html)).toBeLessThan(INVITATION_MAX_BYTES);
        expect(html).not.toMatch(/<img|<script|https?:\/\//);
      }
    });
  }
});
