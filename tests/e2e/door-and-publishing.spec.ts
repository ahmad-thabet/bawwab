import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { require as tsxRequire } from "tsx/cjs/api";

process.env.AUTH_SECRET ??= "e2e-secret-e2e-secret-e2e-secret";
const email = `e2e-door-${crypto.randomUUID()}@example.invalid`;
const password = "password-123";
let ownerId: string;
let adminCookies: Awaited<ReturnType<BrowserContext["cookies"]>>;

test.beforeAll(async ({ browser, baseURL }) => {
  const { eq } = await import("drizzle-orm");
  const { getDb, schema } = (tsxRequire("../../src/server/db", __filename) as typeof import("../../src/server/db"));
  const { createAdminUser } = (tsxRequire("../../src/server/services/setup", __filename) as typeof import("../../src/server/services/setup"));
  await createAdminUser({ name: "Test Event Owner", email, password });
  const [owner] = await getDb().select().from(schema.user).where(eq(schema.user.email, email));
  ownerId = owner.id;
  const context = await browser.newContext({ baseURL });
  try {
    await signIn(await context.newPage());
    adminCookies = await context.cookies();
  } finally {
    await context.close();
  }
});

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/admin$/, { timeout: 15_000 });
}

async function makeFixture(key: string, locale: "en" | "ar") {
  const { getTemplate } = (tsxRequire("../../src/templates", __filename) as typeof import("../../src/templates"));
  const { createEvent, updateEvent } = (tsxRequire("../../src/server/services/events", __filename) as typeof import("../../src/server/services/events"));
  const { publishEvent } = (tsxRequire("../../src/server/services/publish", __filename) as typeof import("../../src/server/services/publish"));
  const template = getTemplate(key)!;
  const created = await createEvent({ ownerId, templateKey: key, title: `Test Event ${locale} ${key}`, locale });
  if (!created.ok) throw new Error("Fixture creation failed");
  const content = template.manifest.sample[locale];
  if (!(await updateEvent({ id: created.event.id, ownerId, content, rsvpEnabled: true, maxPartySize: 3 })).ok) throw new Error("Fixture edit failed");
  if (!(await publishEvent(created.event.id, ownerId)).ok) throw new Error("Fixture publish failed");
  return { event: created.event, content };
}

async function audit(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(result.violations.filter((rule) => rule.impact === "serious" || rule.impact === "critical").map((rule) => `${rule.id}: ${rule.nodes.map((node) => node.target.join(" ")).join(", ")}`)).toEqual([]);
}

async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
}

for (const locale of ["en", "ar"] as const) {
  const ar = locale === "ar";
  test(`preview parity and stable links for ${locale}`, async ({ page, context, browser, baseURL }) => {
    const { listTemplates } = (tsxRequire("../../src/templates", __filename) as typeof import("../../src/templates"));
    const { addGuest, revokeGuest } = (tsxRequire("../../src/server/services/guests", __filename) as typeof import("../../src/server/services/guests"));
    const { createEvent, updateEvent } = (tsxRequire("../../src/server/services/events", __filename) as typeof import("../../src/server/services/events"));
    const { publishEvent, unpublishEvent } = (tsxRequire("../../src/server/services/publish", __filename) as typeof import("../../src/server/services/publish"));
    await context.addCookies(adminCookies);
    const incomplete = await createEvent({ ownerId, templateKey: "wedding-classic", title: "Draft fixture", locale });
    if (!incomplete.ok) throw new Error("Draft fixture failed");
    const draftPreview = await page.goto(`/preview/${incomplete.event.id}`);
    expect(draftPreview?.status()).toBe(200);
    await expect(page.getByText(ar ? "أكمل الحقول المطلوبة لعرض معاينة الدعوة." : "Complete the required fields to preview your invitation.")).toBeVisible();
    const publicContext = await browser.newContext({ baseURL, viewport: { width: 360, height: 800 } });
    const publicPage = await publicContext.newPage();
    for (const template of listTemplates()) {
      const { event } = await makeFixture(template.manifest.key, locale);
      await page.goto(`/preview/${event.id}`);
      await expect(page.getByRole("article")).toBeVisible();
      await publicPage.goto(`/i/${event.slug}`);
      await expect(publicPage.getByRole("article")).toHaveText(await page.getByRole("article").innerText(), { useInnerText: true });
      await expect(publicPage.getByRole("main")).toHaveAttribute("dir", ar ? "rtl" : "ltr");
      await expectNoOverflow(publicPage);
    }
    const { event, content } = await makeFixture("wedding-classic", locale);
    const guests = await Promise.all(["Test Guest 01", "Test Guest 02"].map((name) => addGuest(event.id, ownerId, { name })));
    const codes = guests.map((made) => {
      if (!made.ok || !made.guest) throw new Error("Fixture guest failed");
      return made.guest;
    });
    const generic = `/i/${event.slug}`;
    const personal = `/g/${codes[0].code}`;
    await updateEvent({ id: event.id, ownerId, content: { ...content, couple_names: "Fixture update" } });
    for (const path of [generic, personal]) {
      await publicPage.goto(path);
      await expect(publicPage.getByRole("heading", { name: "Fixture update" })).toBeVisible();
    }
    await unpublishEvent(event.id, ownerId);
    for (const path of [generic, personal]) {
      await publicPage.goto(path);
      await expect(publicPage.getByText("This invitation is not available")).toBeVisible();
      await expect(publicPage.getByText("Fixture update")).toHaveCount(0);
    }
    await publishEvent(event.id, ownerId);
    await publicPage.goto(generic);
    await expect(publicPage.getByRole("heading", { name: "Fixture update" })).toBeVisible();
    await publicPage.goto(personal);
    await expect(publicPage.getByText("Test Guest 01")).toBeVisible();
    await revokeGuest(codes[0].id, event.id, ownerId);
    await publicPage.goto(personal);
    await expect(publicPage.getByText("This invitation is not available")).toBeVisible();
    await expect(publicPage.getByText("Test Guest 01")).toHaveCount(0);
    await publicPage.goto(`/g/${codes[1].code}`);
    await expect(publicPage.getByText("Test Guest 02")).toBeVisible();
    await publicContext.close();
  });

  test(`small-screen RSVP and offline door recovery for ${locale}`, async ({ page, context, baseURL }) => {
    const { event } = await makeFixture("wedding-classic", locale);
    const { addGuest, revokeGuest } = (tsxRequire("../../src/server/services/guests", __filename) as typeof import("../../src/server/services/guests"));
    const { createDoorLink } = (tsxRequire("../../src/server/services/checkin", __filename) as typeof import("../../src/server/services/checkin"));
    const made = await addGuest(event.id, ownerId, { name: "Test Guest 01" });
    if (!made.ok || !made.guest) throw new Error("Guest fixture failed");
    const guest = made.guest;
    const door = await createDoorLink(event.id, ownerId);
    if (!door) throw new Error("Door fixture failed");
    await context.addCookies([{ name: "bw_locale", value: locale, url: baseURL! }]);
    await context.addInitScript(() => {
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: async () => { throw new DOMException("Fixture permission denied", "NotAllowedError"); } });
    });
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route("**/*", async (route) => {
      if (["image", "font"].includes(route.request().resourceType())) await route.abort();
      else await route.continue();
    });
    await page.goto(`/g/${guest.code}`);
    await expect(page.getByRole("main")).toHaveAttribute("lang", locale);
    await expect(page.getByText("Test Guest 01")).toBeVisible();
    await expectNoOverflow(page);
    const accept = page.getByRole("radio", { name: ar ? "أقبل بفرح" : "Joyfully accept" });
    await accept.focus();
    await page.keyboard.press("Space");
    await expect(accept).toBeChecked();
    await expect(accept.locator("..")).toHaveCSS("outline-style", "solid");
    await expect(accept.locator("..")).toHaveCSS("transition-property", "none");
    await page.getByRole("button", { name: ar ? "أرسل الرد" : "Send RSVP" }).click();
    await expect(page.getByRole("status").filter({ hasText: ar ? "تم حفظ" : "response was saved" })).toBeVisible();
    await audit(page);
    await page.unrouteAll({ behavior: "wait" });
    await page.goto(`/door/${door.token}`);
    await expect(page.locator("[dir][lang]").first()).toHaveAttribute("dir", ar ? "rtl" : "ltr");
    await expectNoOverflow(page);
    await page.getByRole("button", { name: ar ? "مسح رمز QR" : "Scan QR code" }).click();
    await expect(page.getByText(ar ? "تعذّر فتح الكاميرا." : "Camera access failed.", { exact: false })).toBeVisible();
    const input = page.getByRole("textbox", { name: ar ? "رمز الضيف" : "Guest code" });
    await expect(input).toBeFocused();
    await page.getByRole("button", { name: ar ? "حفظ القائمة للاستخدام دون اتصال" : "Save list for offline use" }).click();
    await expect(page.getByText(ar ? "وقت حفظ قائمة الضيوف:" : "Guest list saved:", { exact: false })).toBeVisible();
    try {
      await context.setOffline(true);
      await input.fill(guest.code);
      await input.press("Enter");
      await page.getByRole("button", { name: ar ? "تسجيل الدخول" : "Check in", exact: true }).click();
      await expect(page.getByText(ar ? "بانتظار الإرسال: 1" : "Waiting to send: 1")).toBeVisible();
      await revokeGuest(guest.id, event.id, ownerId);
    } finally {
      await context.setOffline(false);
    }
    await expect(page.getByRole("alert").filter({ hasText: ar ? "اطلب من المضيف" : "Ask the host" })).toBeVisible();
    await expect(page.getByText(ar ? "بانتظار الإرسال: 0" : "Waiting to send: 0")).toBeVisible();
    await audit(page);
  });
}

test("reads a fixture QR from a simulated camera without a connection", async ({ page, context }) => {
  const { default: QRCode } = await import("qrcode");
  const { createDoorLink } = (tsxRequire("../../src/server/services/checkin", __filename) as typeof import("../../src/server/services/checkin"));
  const { addGuest } = (tsxRequire("../../src/server/services/guests", __filename) as typeof import("../../src/server/services/guests"));
  const { event } = await makeFixture("wedding-classic", "en");
  const made = await addGuest(event.id, ownerId, { name: "Test Guest Camera" });
  const door = await createDoorLink(event.id, ownerId);
  if (!made.ok || !made.guest || !door) throw new Error("Camera fixture failed");
  const guest = made.guest;
  const url = await QRCode.toDataURL(guest.code, { width: 320 });
  await context.addInitScript((fixtureUrl) => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: async () => {
      const frame = document.createElement("canvas");
      frame.width = frame.height = 320;
      const image = new Image();
      image.src = fixtureUrl;
      await image.decode();
      const graphics = frame.getContext("2d")!;
      const stream = frame.captureStream(10);
      // Redraw several frames so the captured stream is live when video starts.
      const timer = window.setInterval(() => {
        if (stream.getTracks().some((track) => track.readyState === "live")) graphics.drawImage(image, 0, 0);
        else window.clearInterval(timer);
      }, 100);
      return stream;
    } });
  }, url);
  await page.goto(`/door/${door.token}`);
  await page.getByRole("button", { name: "Save list for offline use" }).click();
  await expect(page.getByText("Waiting to send: 0")).toBeVisible();
  try {
    await context.setOffline(true);
    await page.getByRole("button", { name: "Scan QR code" }).click();
    await expect(page.getByText("Test Guest Camera")).toBeVisible();
    await page.getByRole("button", { name: "Check in", exact: true }).click();
    await expect(page.getByText("Waiting to send: 1")).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
  await expect(page.getByText("Waiting to send: 0")).toBeVisible();
  const code = page.getByRole("textbox", { name: "Guest code" });
  await code.fill(guest.code);
  await code.press("Enter");
  await expect(page.getByText("Already checked in", { exact: false })).toBeVisible();
});
