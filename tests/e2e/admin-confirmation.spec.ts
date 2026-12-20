import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { require as tsxRequire } from "tsx/cjs/api";

import { addFixtureSession } from "./auth-fixture";

process.env.AUTH_SECRET ??= "e2e-secret-e2e-secret-e2e-secret";

for (const locale of ["en", "ar"] as const) {
  const ar = locale === "ar";
  test(`admin must confirm destructive actions on a small screen (${locale})`, async ({ page, context, baseURL }) => {
    const { createAdminUser } = tsxRequire("../../src/server/services/setup", __filename) as typeof import("../../src/server/services/setup");
    const { createClient } = tsxRequire("../../src/server/services/admin", __filename) as typeof import("../../src/server/services/admin");
    const { getDb, schema } = tsxRequire("../../src/server/db", __filename) as typeof import("../../src/server/db");
    const id = crypto.randomUUID();
    const email = `e2e-confirm-${id}@example.invalid`;
    const password = "test-fixture-password";
    const name = `Test Client ${locale}`;
    await createAdminUser({ name: `Test Admin ${locale}`, email, password });
    const [admin] = await getDb().select().from(schema.user).where(eq(schema.user.email, email));
    const made = await createClient(admin.id, { email: `e2e-client-${id}@example.invalid`, name });
    if (!made.ok || !made.user) throw new Error("Client fixture failed");
    const clientId = made.user.id;
    const disabled = async () => (await getDb().select().from(schema.user).where(eq(schema.user.id, clientId)))[0].disabled;
    await page.setViewportSize({ width: 360, height: 800 });
    await addFixtureSession(context, baseURL, email, password);
    await context.addCookies([{ name: "bw_locale", value: locale, url: baseURL! }]);
    await page.goto("/admin/clients");
    const row = page.getByRole("listitem").filter({ hasText: new RegExp(name, "i") });
    const disable = row.getByRole("button", { name: ar ? "تعطيل" : "Disable", exact: true });
    await disable.click();
    const dialog = page.getByRole("dialog", { name: ar ? "تأكيد إجراء المشرف" : "Confirm this admin action" });
    const input = dialog.getByLabel(ar ? "كلمة المرور الحالية" : "Your current password");
    const confirm = dialog.getByRole("button", { name: ar ? "تأكيد الإجراء" : "Confirm action" });
    await expect(input).toBeFocused();
    expect(await dialog.evaluate((node) => getComputedStyle(node).direction)).toBe(ar ? "rtl" : "ltr");
    const { violations } = await new AxeBuilder({ page }).include("dialog[open]").withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(disable).toBeFocused();
    expect(await disabled()).toBe(false);
    await disable.click();
    await input.fill("wrong-fixture-password");
    await confirm.click();
    await expect(dialog.getByRole("alert")).toHaveText(ar ? "تعذّر التأكيد. حاول مجددًا." : "That confirmation did not work. Try again.");
    expect(await disabled()).toBe(false);
    await input.fill(password);
    await input.press("Enter");
    await expect(dialog).toBeHidden();
    await expect.poll(disabled).toBe(true);
  });
}
