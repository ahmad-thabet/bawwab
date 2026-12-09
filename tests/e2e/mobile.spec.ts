import { expect, test } from "@playwright/test";

/**
 * v0.5.0: an admin on a phone can reach their own events from the nav,
 * create one, and every page shows the app version and the GitHub link.
 */

process.env.AUTH_SECRET ??= "e2e-secret-e2e-secret-e2e-secret";

const stamp = Date.now();
const email = `e2e-mobile-${stamp}@example.com`;
const password = "password-123";

test.use({ viewport: { width: 390, height: 844 } });

test.beforeAll(async () => {
  const { createAdminUser } = await import("../../src/server/services/setup");
  await createAdminUser({ name: "Mobile Admin", email, password });
});

test("admin creates an event on a phone; footer shows version and GitHub", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText(/Bawwab v\d+\.\d+\.\d+/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Bawwab on GitHub" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL("**/admin");

  // On a phone the admin nav is a drawer behind the Menu button.
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "My events" }).click();
  await page.waitForURL("**/dashboard");
  await page.getByLabel("Title").fill(`Phone event ${stamp}`);
  await page.getByRole("button", { name: "Create event" }).click();
  await page.waitForURL("**/events/*");
  await expect(page.getByText(/Bawwab v\d+\.\d+\.\d+/)).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
});

test("language switch flips the page to Arabic RTL, and admin nav opens as a drawer", async ({ page }) => {
  await page.goto("/login");
  await expect(page.locator("[dir=ltr][lang=en]").first()).toBeVisible();
  await page.locator("button[lang=ar]").click();
  await expect(page.locator("[dir=rtl][lang=ar]").first()).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
  // Back to English so later tests keep their default.
  await page.locator("button[lang=en]").click();
  await expect(page.locator("[dir=ltr][lang=en]").first()).toBeVisible();

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL("**/admin");
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});
