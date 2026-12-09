import { expect, test } from "@playwright/test";

/**
 * Playwright e2e (plan v0.2.0): login, create event, publish, a guest
 * opens the personal link and submits an RSVP, and the client sees it.
 * The app server is started by playwright.config.ts against the CI
 * Postgres service; the test user is seeded through the app's own
 * service layer.
 */

process.env.AUTH_SECRET ??= "e2e-secret-e2e-secret-e2e-secret";

const stamp = Date.now();
const email = `e2e-${stamp}@example.com`;
const password = "password-123";
const eventTitle = `E2E Wedding ${stamp}`;

test.beforeAll(async () => {
  const { createAdminUser } = await import("../../src/server/services/setup");
  await createAdminUser({ name: "E2E Admin", email, password });
});

test("client publishes an invite and a guest RSVPs", async ({ page, browser }) => {
  // 1. Login
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  // The seeded user is an admin and lands on /admin; the client
  // dashboard is where events are created.
  await page.waitForURL("**/admin");
  await page.goto("/dashboard");

  // 2. Create an event
  await page.getByLabel("Title").fill(eventTitle);
  await page.getByRole("button", { name: "Create event" }).click();
  await page.waitForURL("**/events/*");

  // 3. Fill the required template fields and enable RSVP
  await page.getByLabel("Couple's names").fill("Layla & Omar");
  await page.getByLabel("Wedding date").fill("2026-06-20");
  await page.getByLabel("Venue").fill("Grand Hall");
  await page.getByLabel("Collect RSVPs on personal links").check();
  // Auto-save is debounced (600 ms); make sure a fresh save cycle ran.
  await page.waitForTimeout(1500);
  await expect(page.getByText("Saved")).toBeVisible({ timeout: 10_000 });

  // 4. Publish
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Your invitation is live")).toBeVisible();

  // 5. Add a guest and grab their personal link
  await page.getByRole("link", { name: "Guests" }).click();
  await page.waitForURL("**/guests");
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Frank E2E");
  await page.getByRole("button", { name: /add/i }).click();
  const row = page.locator("li", { hasText: "Frank E2E" }).first();
  await expect(row).toBeVisible();
  const linkText = await row.locator("p").last().innerText();
  const guestPath = linkText.replace(/^https?:\/\/[^/]+/, "");
  expect(guestPath).toMatch(/^\/g\//);

  // 6. Guest opens the link in a fresh (logged-out) context and RSVPs
  const guestContext = await browser.newContext();
  const guestPage = await guestContext.newPage();
  // The CSP is enforced (v0.12.0): a violation is logged to the console and fails this test.
  const cspViolations: string[] = [];
  guestPage.on("console", (msg) => {
    if (/content security policy/i.test(msg.text())) cspViolations.push(msg.text());
  });
  const guestResponse = await guestPage.goto(guestPath);
  expect(guestResponse?.headers()["cache-control"]).toContain("no-store");
  expect(guestResponse?.headers()["referrer-policy"]).toBe("no-referrer");
  await expect(guestPage.getByText("Frank E2E")).toBeVisible();
  await guestPage.getByText("Joyfully accept").click();
  await guestPage.getByLabel("Number of guests").selectOption("2");
  await guestPage.getByRole("button", { name: "Send RSVP" }).click();
  await expect(guestPage.getByText("Thank you")).toBeVisible();
  expect(cspViolations).toEqual([]);
  await guestContext.close();

  // 7. The client sees the RSVP on the guest list
  await page.reload();
  await expect(page.getByText("RSVP yes (2)")).toBeVisible();
});
