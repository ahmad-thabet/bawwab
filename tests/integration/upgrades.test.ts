import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import { createEvent } from "@/server/services/events";
import { createPackage, assignPackage } from "@/server/services/packages";
import { createAdminUser } from "@/server/services/setup";
import { handleUpgradeRequest, hasOpenUpgradeRequest, listOpenUpgradeRequests, operatorOverview, requestUpgrade } from "@/server/services/upgrades";

process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";

let adminId: string;
let clientId: string;

beforeAll(async () => {
  await createAdminUser({ name: "OpsAdmin", email: `ops-${Date.now()}@example.com`, password: "password-123" });
  const users = await getDb().select().from(schema.user);
  adminId = users.find((u) => u.name === "OpsAdmin")!.id;
  clientId = `ops-client-${Date.now()}`;
  await getDb().insert(schema.user).values({
    id: clientId,
    name: "OpsClient",
    email: `opsclient-${Date.now()}@example.com`,
    emailVerified: true,
    role: "client",
  });
  const pkg = await createPackage({
    name: `ops-${Date.now()}`,
    maxEvents: 2,
    maxGuestsPerEvent: 10,
    allowedTemplates: ["wedding-classic"],
    personalLinks: true,
    csvImport: true,
  });
  await assignPackage(clientId, pkg.id);
});

describe("upgrade requests", () => {
  it("keeps one open request per client and lets the admin handle it", async () => {
    expect(await hasOpenUpgradeRequest(clientId)).toBe(false);
    expect((await requestUpgrade(clientId)).created).toBe(true);
    expect((await requestUpgrade(clientId)).created).toBe(false);
    expect(await hasOpenUpgradeRequest(clientId)).toBe(true);
    const open = await listOpenUpgradeRequests();
    const mine = open.find((r) => r.userId === clientId)!;
    expect(mine.name).toBe("OpsClient");
    expect(await handleUpgradeRequest(adminId, mine.id)).toBe(true);
    expect(await handleUpgradeRequest(adminId, mine.id)).toBe(false);
    expect(await hasOpenUpgradeRequest(clientId)).toBe(false);
    const audit = await getDb().select().from(schema.auditLog).where(eq(schema.auditLog.target, clientId));
    expect(audit.some((a) => a.action === "upgrade.handled")).toBe(true);
  });
});

describe("operator overview", () => {
  it("lists paid invoices, expiring subscriptions and clients near a limit", async () => {
    const e = await createEvent({ ownerId: clientId, templateKey: "wedding-classic", title: "Ops 1", locale: "en" });
    expect(e.ok).toBe(true);
    await createEvent({ ownerId: clientId, templateKey: "wedding-classic", title: "Ops 2", locale: "en" });
    const db = getDb();
    await db
      .update(schema.subscription)
      .set({ endsAt: new Date(Date.now() + 5 * 86_400_000) })
      .where(eq(schema.subscription.userId, clientId));
    await db.insert(schema.invoice).values({
      id: `inv-ops-${Date.now()}`,
      number: 900000 + Math.floor(Math.random() * 90000),
      userId: clientId,
      amount: 100,
      currency: "ILS",
      status: "paid",
      paidAt: new Date(),
    });
    const o = await operatorOverview();
    expect(o.nearLimit.find((c) => c.id === clientId)?.level).toBe("full");
    expect(o.expiring.some((s) => s.userId === clientId)).toBe(true);
    expect(o.paid.some((p) => p.currency === "ILS" && p.total >= 100)).toBe(true);
  });
});
