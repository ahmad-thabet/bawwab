import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * v0.12.0 accessibility audit: axe (WCAG 2 A and AA rules) on the key pages in
 * English and Arabic, and the signed-in pages in light and dark mode. The test
 * fails on critical and serious findings and prints what and where.
 */

process.env.AUTH_SECRET ??= "e2e-secret-e2e-secret-e2e-secret";

const stamp = Date.now();
const email = `e2e-a11y-${stamp}@example.com`;
const password = "password-123";

test.beforeAll(async () => {
  const { createAdminUser } = await import("../../src/server/services/setup");
  await createAdminUser({ name: "A11y Admin", email, password });
});

async function audit(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const bad = results.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
  const summary = bad.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
  expect(summary, `${label}\n${summary.join("\n")}`).toEqual([]);
}

for (const lang of ["en", "ar"] as const) {
  test(`public pages have no serious findings (${lang})`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "bw_locale", value: lang, url: baseURL! }]);
    for (const path of ["/", `/?lang=${lang}`, "/login"]) {
      await page.goto(path);
      await audit(page, `${path} ${lang}`);
    }
  });
}

for (const theme of ["light", "dark"] as const) {
  test(`signed-in pages have no serious findings (${theme})`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "bw_theme", value: theme, url: baseURL! }]);
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForURL("**/admin");
    for (const path of ["/admin", "/admin/payments", "/admin/security", "/admin/invoices", "/billing", "/dashboard"]) {
      await page.goto(path);
      await audit(page, `${path} ${theme}`);
    }
  });
}
