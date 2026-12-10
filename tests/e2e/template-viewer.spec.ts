import { expect, test } from "@playwright/test";

process.env.AUTH_SECRET ??= "e2e-secret-e2e-secret-e2e-secret";

test("view a bilingual template sample without submitting the event form", async ({ page, browser }) => {
  const email = `e2e-viewer-${crypto.randomUUID()}@example.com`;
  const password = "password-123";
  const { createAdminUser } = await import("../../src/server/services/setup");
  await createAdminUser({ name: "Template Tester", email, password });

  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL("**/admin");
  await page.goto("/dashboard");
  await page.getByLabel("Title").fill("Unsubmitted party");
  await page.getByLabel("Template", { exact: true }).selectOption("birthday-fun");
  await page.getByLabel("Language", { exact: true }).selectOption("ar");
  const popup = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Preview template (opens in a new tab)" }).click();
  const sample = await popup;
  await expect(sample).toHaveURL(/\/dashboard\/templates\/birthday-fun\?lang=ar$/);
  await expect(sample.getByRole("region", { name: "عيد ميلاد مرح" })).toHaveAttribute("dir", "rtl");
  await expect(sample.getByRole("heading", { name: "لينا" })).toBeVisible();
  await sample.getByRole("link", { name: "English" }).click();
  await expect(sample.getByRole("heading", { name: "Lina" })).toBeVisible();
  await sample.close();
  await expect(page.getByLabel("Title")).toHaveValue("Unsubmitted party");
  await expect(page.getByLabel("Template", { exact: true })).toHaveValue("birthday-fun");
  await expect(page.getByLabel("Language", { exact: true })).toHaveValue("ar");
  await expect(page.getByText("No events yet")).toBeVisible();

  await page.goto("/admin/templates");
  await page.getByRole("link", { name: "Preview template: Classic Wedding" }).click();
  await expect(page.getByRole("heading", { name: "Layla & Omar" })).toBeVisible();
  await page.getByRole("link", { name: "Templates", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/templates$/);

  const guest = await browser.newContext();
  const guestPage = await guest.newPage();
  await guestPage.goto("/dashboard/templates/birthday-fun?lang=ar");
  await expect(guestPage).toHaveURL(/\/login$/);
  await guest.close();
});
