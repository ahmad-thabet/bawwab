import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import {
  createInvoice,
  getInvoice,
  listInvoices,
  markInvoicePaid,
  voidInvoice,
} from "@/server/services/billing";
import { getEffectivePackage, createPackage } from "@/server/services/packages";
import { createClient } from "@/server/services/admin";
import { createAdminUser } from "@/server/services/setup";
import { eq } from "drizzle-orm";

process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";

let adminId: string;
let clientId: string;
let proPackageId: string;

beforeAll(async () => {
  const stamp = Date.now();
  await createAdminUser({
    name: "BillingAdmin",
    email: `billing-admin-${stamp}@example.com`,
    password: "password-123",
  });
  const users = await getDb().select().from(schema.user);
  adminId = users.find((u) => u.name === "BillingAdmin")!.id;

  const client = await createClient(adminId, {
    name: "BillingClient",
    email: `billing-client-${stamp}@example.com`,
    password: "password-123",
    locale: "en",
  });
  if (!client.ok || !client.user) throw new Error("client setup failed");
  clientId = client.user.id;

  const pkg = await createPackage({
    name: `pro-${stamp}`,
    maxEvents: 5,
    maxGuestsPerEvent: 500,
    allowedTemplates: ["wedding-classic"],
    personalLinks: true,
    csvImport: true,
    durationDays: 30,
  });
  proPackageId = pkg.id;
});

describe("billing", () => {
  it("creates invoices with sequential numbers", async () => {
    const first = await createInvoice(adminId, {
      userId: clientId,
      amount: 100,
      packageId: proPackageId,
    });
    const second = await createInvoice(adminId, {
      userId: clientId,
      amount: 250,
      packageId: proPackageId,
    });
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(second.invoice!.number).toBe(first.invoice!.number + 1);
  });

  it("marking a payment changes the client's package", async () => {
    const created = await createInvoice(adminId, {
      userId: clientId,
      amount: 150,
      currency: "usd",
      packageId: proPackageId,
      note: "Pro upgrade",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.invoice!.currency).toBe("USD");

    const result = await markInvoicePaid(adminId, created.invoice!.id, {
      method: "bank_transfer",
      reference: "TRX-123",
    });
    expect(result.ok).toBe(true);

    const effective = await getEffectivePackage(clientId);
    expect(effective?.pkg.id).toBe(proPackageId);
    // durationDays = 30 -> the new subscription expires about 30 days out.
    const endsAt = effective?.subscription?.endsAt;
    expect(endsAt).toBeTruthy();
    const days = (endsAt!.getTime() - Date.now()) / (24 * 60 * 60 * 1000);
    expect(days).toBeGreaterThan(29);
    expect(days).toBeLessThan(31);

    const detail = await getInvoice(created.invoice!.id);
    expect(detail?.invoice.status).toBe("paid");
    expect(detail?.payment?.method).toBe("bank_transfer");
    expect(detail?.payment?.reference).toBe("TRX-123");
  });

  it("refuses to mark a paid invoice paid again", async () => {
    const created = await createInvoice(adminId, {
      userId: clientId,
      amount: 10,
    });
    if (!created.ok) throw new Error("setup failed");
    await markInvoicePaid(adminId, created.invoice!.id, { method: "cash" });
    const again = await markInvoicePaid(adminId, created.invoice!.id, {
      method: "cash",
    });
    expect(again.ok).toBe(false);
    if (again.ok) return;
    expect(again.error).toBe("not_open");
  });

  it("a package-less invoice records payment without touching the package", async () => {
    const before = await getEffectivePackage(clientId);
    const created = await createInvoice(adminId, {
      userId: clientId,
      amount: 75,
      note: "Extra guests",
    });
    if (!created.ok) throw new Error("setup failed");
    const paid = await markInvoicePaid(adminId, created.invoice!.id, {
      method: "wallet",
    });
    expect(paid.ok).toBe(true);
    const after = await getEffectivePackage(clientId);
    expect(after?.pkg.id).toBe(before?.pkg.id);
  });

  it("voided invoices cannot be paid", async () => {
    const created = await createInvoice(adminId, {
      userId: clientId,
      amount: 5,
    });
    if (!created.ok) throw new Error("setup failed");
    const voided = await voidInvoice(adminId, created.invoice!.id);
    expect(voided.ok).toBe(true);
    const paid = await markInvoicePaid(adminId, created.invoice!.id, {
      method: "cash",
    });
    expect(paid.ok).toBe(false);
  });

  it("lists invoices with client and package names", async () => {
    const rows = await listInvoices(clientId);
    expect(rows.length).toBeGreaterThanOrEqual(5);
    expect(rows[0].clientName).toBe("BillingClient");
    const withPackage = rows.find((r) => r.invoice.packageId === proPackageId);
    expect(withPackage?.packageName).toContain("pro-");
  });

  it("rejects a negative amount and an unknown client", async () => {
    const badAmount = await createInvoice(adminId, { userId: clientId, amount: -1 });
    expect(badAmount.ok).toBe(false);
    const badClient = await createInvoice(adminId, {
      userId: "no-such-user",
      amount: 10,
    });
    expect(badClient.ok).toBe(false);
    if (!badClient.ok) expect(badClient.error).toBe("not_found");
  });

  it("writes audit rows for invoice actions", async () => {
    const rows = await getDb()
      .select()
      .from(schema.auditLog)
      .where(eq(schema.auditLog.adminId, adminId));
    const actions = rows.map((r) => r.action);
    expect(actions).toContain("invoice.create");
    expect(actions).toContain("invoice.paid");
    expect(actions).toContain("invoice.void");
  });
});
