import { randomUUID } from "node:crypto";

import { and, desc, eq, max } from "drizzle-orm";

import { getDb, schema } from "../db";
import { logAudit } from "./admin";

import { newInvoiceReference } from "@/lib/billing";

export { formatAmount, invoiceNumber } from "@/lib/billing";

export type Invoice = typeof schema.invoice.$inferSelect;
export type Payment = typeof schema.payment.$inferSelect;

export type InvoiceRow = {
  invoice: Invoice;
  clientName: string;
  clientEmail: string;
  packageName: string | null;
};

export type InvoiceDetail = InvoiceRow & {
  payment: Payment | null;
};

export type BillingResult =
  | { ok: true; invoice?: Invoice }
  | { ok: false; error: "not_found" | "not_open" | "bad_input" };

// --- Invoices (manual bank/wallet transfers; no provider in v0.3.0) ---

export async function createInvoice(
  adminId: string,
  input: {
    userId: string;
    packageId?: string | null;
    amount: number;
    currency?: string;
    note?: string;
  },
): Promise<BillingResult> {
  if (!Number.isInteger(input.amount) || input.amount < 0) {
    return { ok: false, error: "bad_input" };
  }
  const db = getDb();
  const clients = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.id, input.userId))
    .limit(1);
  if (!clients[0]) return { ok: false, error: "not_found" };

  const invoice = await db.transaction(async (tx) => {
    const latest = await tx
      .select({ n: max(schema.invoice.number) })
      .from(schema.invoice);
    const number = (latest[0]?.n ?? 0) + 1;
    const rows = await tx
      .insert(schema.invoice)
      .values({
        id: randomUUID(),
        number,
        userId: input.userId,
        packageId: input.packageId || null,
        amount: input.amount,
        currency: (input.currency ?? "ILS").toUpperCase(),
        note: input.note?.trim() || null,
        reference: newInvoiceReference(number),
        dueAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      })
      .returning();
    return rows[0];
  });
  await logAudit(adminId, "invoice.create", invoice.id, `number=${invoice.number}`);
  return { ok: true, invoice };
}

export async function listInvoices(userId?: string): Promise<InvoiceRow[]> {
  const db = getDb();
  const base = db
    .select({
      invoice: schema.invoice,
      clientName: schema.user.name,
      clientEmail: schema.user.email,
      packageName: schema.pkg.name,
    })
    .from(schema.invoice)
    .innerJoin(schema.user, eq(schema.invoice.userId, schema.user.id))
    .leftJoin(schema.pkg, eq(schema.invoice.packageId, schema.pkg.id))
    .orderBy(desc(schema.invoice.number));
  const rows = userId ? await base.where(eq(schema.invoice.userId, userId)) : await base;
  return rows;
}

export async function getInvoice(id: string): Promise<InvoiceDetail | null> {
  const db = getDb();
  const rows = await db
    .select({
      invoice: schema.invoice,
      clientName: schema.user.name,
      clientEmail: schema.user.email,
      packageName: schema.pkg.name,
      payment: schema.payment,
    })
    .from(schema.invoice)
    .innerJoin(schema.user, eq(schema.invoice.userId, schema.user.id))
    .leftJoin(schema.pkg, eq(schema.invoice.packageId, schema.pkg.id))
    .leftJoin(schema.payment, eq(schema.payment.invoiceId, schema.invoice.id))
    .where(eq(schema.invoice.id, id))
    .limit(1);
  return rows[0] ?? null;
}

/**
 * Mark an invoice paid. Records the manual payment and, when the invoice
 * names a package, moves the client to that package (plan v0.3.0 upgrade/
 * downgrade flow): the new subscription runs for the package's duration.
 */
export async function markInvoicePaid(
  adminId: string,
  invoiceId: string,
  input: { method: "bank_transfer" | "wallet" | "cash" | "other"; reference?: string },
): Promise<BillingResult> {
  const db = getDb();
  const result = await db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(schema.invoice)
      .where(eq(schema.invoice.id, invoiceId))
      .limit(1);
    const inv = rows[0];
    if (!inv) return { ok: false as const, error: "not_found" as const };
    if (inv.status !== "open") return { ok: false as const, error: "not_open" as const };

    const now = new Date();
    await tx
      .update(schema.invoice)
      .set({ status: "paid", paidAt: now })
      .where(eq(schema.invoice.id, invoiceId));
    await tx.insert(schema.payment).values({
      id: randomUUID(),
      invoiceId,
      method: input.method,
      reference: input.reference?.trim() || null,
      recordedBy: adminId,
    });

    if (inv.packageId) {
      const packages = await tx
        .select()
        .from(schema.pkg)
        .where(eq(schema.pkg.id, inv.packageId))
        .limit(1);
      const pack = packages[0];
      if (pack) {
        const endsAt = pack.durationDays
          ? new Date(now.getTime() + pack.durationDays * 24 * 60 * 60 * 1000)
          : null;
        await tx
          .update(schema.subscription)
          .set({ status: "expired" })
          .where(
            and(
              eq(schema.subscription.userId, inv.userId),
              eq(schema.subscription.status, "active"),
            ),
          );
        await tx.insert(schema.subscription).values({
          id: randomUUID(),
          userId: inv.userId,
          packageId: pack.id,
          source: "admin",
          endsAt,
        });
      }
    }
    return { ok: true as const, invoice: inv };
  });
  if (result.ok) {
    await logAudit(adminId, "invoice.paid", invoiceId, input.method);
  }
  return result;
}

export async function voidInvoice(
  adminId: string,
  invoiceId: string,
): Promise<BillingResult> {
  const db = getDb();
  const rows = await db
    .update(schema.invoice)
    .set({ status: "void" })
    .where(and(eq(schema.invoice.id, invoiceId), eq(schema.invoice.status, "open")))
    .returning();
  if (!rows[0]) return { ok: false, error: "not_open" };
  await logAudit(adminId, "invoice.void", invoiceId);
  return { ok: true, invoice: rows[0] };
}

