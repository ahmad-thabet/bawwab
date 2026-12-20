import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { require as tsxRequire } from "tsx/cjs/api";

process.env.AUTH_SECRET ??= "e2e-secret-e2e-secret-e2e-secret";

for (const locale of ["en", "ar"] as const) {
  const ar = locale === "ar";
  test(`only an affirmative RSVP has a calendar shortcut (${locale})`, async ({ page }) => {
    const { createAdminUser } = tsxRequire("../../src/server/services/setup", __filename) as typeof import("../../src/server/services/setup");
    const { getDb, schema } = tsxRequire("../../src/server/db", __filename) as typeof import("../../src/server/db");
    const { createEvent, updateEvent } = tsxRequire("../../src/server/services/events", __filename) as typeof import("../../src/server/services/events");
    const { publishEvent } = tsxRequire("../../src/server/services/publish", __filename) as typeof import("../../src/server/services/publish");
    const { addGuest } = tsxRequire("../../src/server/services/guests", __filename) as typeof import("../../src/server/services/guests");
    const email = `e2e-calendar-${crypto.randomUUID()}@example.invalid`;
    await createAdminUser({ name: "Test Calendar Owner", email, password: "test-fixture-password" });
    const [user] = await getDb().select().from(schema.user).where(eq(schema.user.email, email));
    const ownerId = user.id;
    const title = ar ? "فعالية تجريبية" : "Test Calendar Event";
    const venue = ar ? "قاعة تجريبية" : "Fixture Event Hall";
    const event = await createEvent({ ownerId, templateKey: "wedding-classic", title, locale });
    if (!event.ok) throw new Error("Fixture event failed");
    const id = event.event.id;
    const content = { couple_names: "Test Hosts", date: "2027-01-20", time: "19:30", venue };
    expect((await updateEvent({ id, ownerId, content, timeZone: "America/Los_Angeles", rsvpEnabled: true })).ok).toBe(true);
    expect((await publishEvent(id, ownerId)).ok).toBe(true);
    const made = await addGuest(id, ownerId, { name: "Test Guest Private" });
    if (!made.ok || !made.guest) throw new Error("Guest fixture failed");
    await page.setViewportSize({ width: 360, height: 800 });
    const path = `/g/${made.guest.code}`;
    await page.goto(path);
    const rsvp = page.locator("section").filter({ has: page.getByRole("heading", { name: ar ? "هل ستشاركنا؟" : "Will you join us?" }) });
    const shortcut = rsvp.getByRole("link", { name: ar ? "تنزيل ملف التقويم (.ics)" : "Download .ics" });
    const send = rsvp.getByRole("button", { name: ar ? "أرسل الرد" : "Send RSVP" });
    await expect(shortcut).toHaveCount(0);
    await rsvp.getByText(ar ? "أقبل بفرح" : "Joyfully accept").click();
    await send.click();
    await expect(shortcut).toBeVisible();
    await expect(rsvp.getByRole("radio", { name: ar ? "أقبل بفرح" : "Joyfully accept" })).toBeChecked();
    await expect(rsvp).toHaveAttribute("dir", ar ? "rtl" : "ltr");
    await shortcut.focus();
    await expect(shortcut).toBeFocused();
    const download = page.waitForEvent("download");
    await shortcut.press("Enter");
    const file = await download;
    expect(file.suggestedFilename()).toBe("invitation.ics");
    const ics = await readFile((await file.path())!, "utf8");
    expect(ics).toContain("DTSTART:20270121T033000Z");
    expect(ics).toContain(`SUMMARY:${title}`);
    expect(ics).toContain(`LOCATION:${venue}`);
    expect(ics).not.toContain(made.guest.name);
    expect(ics).not.toContain(made.guest.code);
    await rsvp.getByText(ar ? "أعتذر عن الحضور" : "Regretfully decline").click();
    await rsvp.getByRole("button", { name: ar ? "تحديث الرد" : "Update response" }).click();
    await expect(shortcut).toHaveCount(0);
  });
}
