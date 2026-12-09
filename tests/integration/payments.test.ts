import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

import { getDb, schema } from "@/server/db";
import { createInvoice } from "@/server/services/billing";
import { createClient } from "@/server/services/admin";
import {
  acceptSubmission,
  listOverdueInvoices,
  listPendingSubmissions,
  rejectSubmission,
  savePaymentMethod,
  sendOverdueReminders,
  submitPayment,
} from "@/server/services/payments";
import { createAdminUser } from "@/server/services/setup";
import { createFakeBlobStore } from "@/server/uploads/store";

process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";

let adminId: string;
let clientId: string;
let otherId: string;
let methodId: string;
const store = createFakeBlobStore();
const png = { data: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]), mime: "image/png" };

async function newInvoice(userId = clientId) {
  const r = await createInvoice(adminId, { userId, amount: 50 });
  if (!r.ok) throw new Error("invoice");
  return r.invoice!;
}

beforeAll(async () => {
  const stamp = Date.now();
  await createAdminUser({ name: "PayAdmin", email: `pay-admin-${stamp}@example.com`, password: "password-123" });
  adminId = (await getDb().select().from(schema.user)).find((u) => u.name === "PayAdmin")!.id;
  const mk = async (name: string) => {
    const c = await createClient(adminId, { name, email: `${name}-${stamp}@example.com`, password: "password-123", locale: "en" });
    if (!c.ok || !c.user) throw new Error("client");
    return c.user.id;
  };
  clientId = await mk("PayClient");
  otherId = await mk("PayOther");
  const m = await savePaymentMethod(adminId, { kind: "bank_transfer", nameEn: "Bank", nameAr: "بنك", instructionsEn: "IBAN dummy", instructionsAr: "آيبان" });
  if (!m.ok) throw new Error("method");
  methodId = m.method.id;
});

describe("payments", () => {
  it("gives invoices a unique readable reference and a due date", async () => {
    const a = await newInvoice();
    const b = await newInvoice();
    expect(a.reference).toMatch(/^BW-\d{4,}-[A-Z2-9]{4}$/);
    expect(a.reference).not.toBe(b.reference);
    expect(a.dueAt).toBeInstanceOf(Date);
  });

  it("validates payment methods", async () => {
    expect((await savePaymentMethod(adminId, { kind: "nope", nameEn: "x", nameAr: "y" })).ok).toBe(false);
    expect((await savePaymentMethod(adminId, { kind: "cash", nameEn: "", nameAr: "y" })).ok).toBe(false);
  });

  it("accepts a submission with a receipt and marks the invoice paid", async () => {
    const inv = await newInvoice();
    const r = await submitPayment(clientId, inv.id, { methodId, reference: "TX1", receipt: png }, store);
    expect(r.ok).toBe(true);
    expect(store.objects.size).toBeGreaterThan(0);
    const dup = await submitPayment(clientId, inv.id, { methodId }, store);
    expect(dup).toEqual({ ok: false, error: "already_pending" });
    expect((await listPendingSubmissions()).some((p) => p.submission.invoiceId === inv.id)).toBe(true);
    if (!r.ok) return;
    expect((await acceptSubmission(adminId, r.id)).ok).toBe(true);
    const after = (await getDb().select().from(schema.invoice).where(eq(schema.invoice.id, inv.id)))[0];
    expect(after.status).toBe("paid");
    expect((await acceptSubmission(adminId, r.id)).ok).toBe(false);
  });

  it("rejects with a reason and lets the client try again", async () => {
    const inv = await newInvoice();
    const r = await submitPayment(clientId, inv.id, { methodId }, store);
    if (!r.ok) throw new Error("submit");
    expect((await rejectSubmission(adminId, r.id, " ")).ok).toBe(false);
    expect((await rejectSubmission(adminId, r.id, "Amount does not match")).ok).toBe(true);
    expect((await submitPayment(clientId, inv.id, { methodId }, store)).ok).toBe(true);
  });

  it("refuses other people's invoices, bad receipts and closed invoices", async () => {
    const inv = await newInvoice();
    expect(await submitPayment(otherId, inv.id, {}, store)).toEqual({ ok: false, error: "not_found" });
    expect(await submitPayment(clientId, inv.id, { receipt: { data: new Uint8Array([1]), mime: "application/pdf" } }, store)).toEqual({ ok: false, error: "bad_receipt" });
    await getDb().update(schema.invoice).set({ status: "void" }).where(eq(schema.invoice.id, inv.id));
    expect(await submitPayment(clientId, inv.id, {}, store)).toEqual({ ok: false, error: "not_open" });
  });

  it("lists overdue invoices and sends one reminder per week through the transport", async () => {
    const inv = await newInvoice();
    await getDb().update(schema.invoice).set({ dueAt: new Date(Date.now() - 86_400_000) }).where(eq(schema.invoice.id, inv.id));
    expect((await listOverdueInvoices()).some((i) => i.id === inv.id)).toBe(true);
    const sent: string[] = [];
    const transport = async (m: { to: string }) => void sent.push(m.to);
    const first = await sendOverdueReminders(adminId, { transport });
    expect(first.ok && first.sent).toBeGreaterThan(0);
    const before = sent.length;
    await sendOverdueReminders(adminId, { transport });
    expect(sent.length).toBe(before);
  });

  it("does nothing when email is not set up", async () => {
    const r = await sendOverdueReminders(adminId);
    expect(r).toEqual({ ok: false, error: "email_off" });
  });
});
