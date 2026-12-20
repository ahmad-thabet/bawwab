import { expect, test, type BrowserContext } from "@playwright/test";

/**
 * v0.5.0: an admin on a phone can reach their own events from the nav,
 * create one, and every page shows the app version and the GitHub link.
 */

process.env.AUTH_SECRET ??= "e2e-secret-e2e-secret-e2e-secret";

const stamp = Date.now();
const email = `e2e-mobile-${stamp}@example.com`;
const password = "password-123";
let adminCookies: Awaited<ReturnType<BrowserContext["cookies"]>>;

test.use({ viewport: { width: 390, height: 844 } });

// Sign in once per worker. These layout tests then start from clean contexts
// with the fixture session, rather than competing for the login rate limit.
test.beforeAll(async ({ browser, baseURL }) => {
  const { createAdminUser } = await import("../../src/server/services/setup");
  await createAdminUser({ name: "Mobile Admin", email, password });
  const context = await browser.newContext({ baseURL });
  try {
    const page = await context.newPage();
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    const signedIn = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/auth/sign-in/email");
    await page.getByRole("button", { name: /sign in/i }).click();
    expect((await signedIn).status()).toBe(200);
    await expect(page).toHaveURL(/\/admin$/);
    adminCookies = await context.cookies();
  } finally {
    await context.close();
  }
});

test("admin creates an event on a phone; footer shows version and GitHub", async ({ page, context }) => {
  await context.addCookies(adminCookies);
  await page.goto("/admin");
  await expect(page.getByText(/Bawwab v\d+\.\d+\.\d+/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Bawwab on GitHub" })).toBeVisible();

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

test("language switch flips the page to Arabic RTL, and admin nav opens as a drawer", async ({ page, context }) => {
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

  await context.addCookies(adminCookies);
  await page.goto("/admin");
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("admin navigation stays usable at 320px, in landscape, and in Arabic", async ({ page, context }) => {
  const noOverflow = () => expect.poll(() => page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  )).toBe(true);
  await page.setViewportSize({ width: 320, height: 640 });
  await context.addCookies(adminCookies);
  await page.goto("/admin");

  const menu = page.getByRole("button", { name: "Menu", exact: true });
  const drawer = page.getByRole("dialog");
  await noOverflow();
  await menu.click();
  await expect(drawer.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
  await expect(drawer.getByRole("button", { name: "Close menu" })).toBeFocused();
  await page.setViewportSize({ width: 640, height: 320 });
  await expect.poll(() => drawer.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await drawer.getByRole("link", { name: "Payments" }).click();
  await expect(page).toHaveURL(/\/admin\/payments$/);
  await expect(drawer).toBeHidden();
  await expect(menu).toBeFocused();

  await page.setViewportSize({ width: 320, height: 640 });
  await menu.click();
  await drawer.locator("button[lang=ar]").click();
  await expect(page.locator("[dir=rtl][lang=ar]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await noOverflow();
  for (const path of ["clients", "invoices", "payments", "domains", "packages", "templates", "settings", "security"]) {
    await page.goto(`/admin/${path}`);
    await expect(page.getByRole("main")).toBeVisible();
    await noOverflow();
  }
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.getByRole("navigation").locator('a[aria-current="page"]')).toHaveAttribute("href", "/admin/security");
  await noOverflow();
});
