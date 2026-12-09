import { randomUUID } from "node:crypto";

import { and, asc, desc, eq, lt } from "drizzle-orm";

import { getDb, schema } from "../db";
import { isEmailConfigured, sendEmail, type EmailTransport } from "../email";
import { getPaymentMethod, type PaymentKind } from "../payments/method";
import { getBlobStore, type BlobStore } from "../uploads/store";
import { ALLOWED_IMAGE_TYPES, MAX_FILE_BYTES, matchesImageSignature } from "./uploads";
import { logAudit } from "./admin";

export type PaymentMethodRow = typeof schema.paymentMethod.$inferSelect;
const KINDS: PaymentKind[] = ["bank_transfer", "wallet", "cash", "other"];

// --- Methods (admin defines, everyone signed in reads the enabled ones) ---

export async function listPaymentMethods(onlyEnabled = false): Promise<PaymentMethodRow[]> {
  const rows = await getDb().select().from(schema.paymentMethod).orderBy(asc(schema.paymentMethod.createdAt));
  return onlyEnabled ? rows.filter((r) => r.enabled) : rows;
}

export type MethodInput = {
  kind: string;
  nameEn: string;
  nameAr: string;
  instructionsEn?: string;
  instructionsAr?: string;
  enabled?: boolean;
};

export async function savePaymentMethod(adminId: string, input: MethodInput, id?: string) {
  const kind = KINDS.find((k) => k === input.kind);
  const nameEn = input.nameEn.trim().slice(0, 80);
  const nameAr = input.nameAr.trim().slice(0, 80);
  if (!kind || !nameEn || !nameAr) return { ok: false as const, error: "bad_input" as const };
  const values = {
    kind,
    nameEn,
    nameAr,
    instructionsEn: (input.instructionsEn ?? "").trim().slice(0, 2000),
    instructionsAr: (input.instructionsAr ?? "").trim().slice(0, 2000),
    enabled: input.enabled ?? true,
  };
  const db = getDb();
  if (id) {
    const rows = await db.update(schema.paymentMethod).set(values).where(eq(schema.paymentMethod.id, id)).returning();
    if (!rows[0]) return { ok: false as const, error: "not_found" as const };
    await logAudit(adminId, "payment_method.update", id);
    return { ok: true as const, method: rows[0] };
  }
  const rows = await db.insert(schema.paymentMethod).values({ id: randomUUID(), ...values }).returning();
  await logAudit(adminId, "payment_method.create", rows[0].id);
  return { ok: true as const, method: rows[0] };
}

export async function deletePaymentMethod(adminId: string, id: string): Promise<boolean> {
  const rows = await getDb().delete(schema.paymentMethod).where(eq(schema.paymentMethod.id, id)).returning({ id: schema.paymentMethod.id });
  if (rows.length === 0) return false;
  await logAudit(adminId, "payment_method.delete", id);
  return true;
}

// --- "I paid" submissions ---

export type SubmitResult =
  | { ok: true; id: string }
  | { ok: false; error: "not_found" | "not_open" | "already_pending" | "bad_receipt" | "store_unavailable" | "bad_input" };

/** A client says they paid an open invoice of theirs. The receipt image is optional. */
export async function submitPayment(
  userId: string,
  invoiceId: string,
  input: { methodId?: string | null; reference?: string; receipt?: { data: Uint8Array; mime: string } | null },
  store?: BlobStore,
): Promise<SubmitResult> {
  const db = getDb();
  const inv = (await db.select().from(schema.invoice).where(and(eq(schema.invoice.id, invoiceId), eq(schema.invoice.userId, userId))).limit(1))[0];
  if (!inv) return { ok: false, error: "not_found" };
  if (inv.status !== "open") return { ok: false, error: "not_open" };
  const pending = await db
    .select({ id: schema.paymentSubmission.id })
    .from(schema.paymentSubmission)
    .where(and(eq(schema.paymentSubmission.invoiceId, invoiceId), eq(schema.paymentSubmission.status, "pending")))
    .limit(1);
  if (pending.length > 0) return { ok: false, error: "already_pending" };
  let methodId: string | null = null;
  if (input.methodId) {
    const m = (await db.select().from(schema.paymentMethod).where(and(eq(schema.paymentMethod.id, input.methodId), eq(schema.paymentMethod.enabled, true))).limit(1))[0];
    if (!m) return { ok: false, error: "bad_input" };
    methodId = m.id;
  }
  const id = randomUUID();
  let receiptUrl: string | null = null;
  if (input.receipt) {
    const ext = ALLOWED_IMAGE_TYPES[input.receipt.mime];
    if (!ext || input.receipt.data.byteLength === 0 || input.receipt.data.byteLength > MAX_FILE_BYTES || !matchesImageSignature(input.receipt.data, input.receipt.mime)) {
      return { ok: false, error: "bad_receipt" };
    }
    try {
      const blobStore = store ?? (await getBlobStore());
      receiptUrl = await blobStore.put(`receipts/${userId}/${id}.${ext}`, input.receipt.data, input.receipt.mime);
    } catch {
      return { ok: false, error: "store_unavailable" };
    }
  }
  await db.insert(schema.paymentSubmission).values({
    id,
    invoiceId,
    userId,
    methodId,
    reference: input.reference?.trim().slice(0, 120) || null,
    receiptUrl,
  });
  return { ok: true, id };
}

export async function listPendingSubmissions() {
  return getDb()
    .select({
      submission: schema.paymentSubmission,
      invoiceNumber: schema.invoice.number,
      invoiceReference: schema.invoice.reference,
      amount: schema.invoice.amount,
      currency: schema.invoice.currency,
      clientName: schema.user.name,
      clientEmail: schema.user.email,
      methodNameEn: schema.paymentMethod.nameEn,
    })
    .from(schema.paymentSubmission)
    .innerJoin(schema.invoice, eq(schema.paymentSubmission.invoiceId, schema.invoice.id))
    .innerJoin(schema.user, eq(schema.paymentSubmission.userId, schema.user.id))
    .leftJoin(schema.paymentMethod, eq(schema.paymentSubmission.methodId, schema.paymentMethod.id))
    .where(eq(schema.paymentSubmission.status, "pending"))
    .orderBy(asc(schema.paymentSubmission.createdAt));
}

/** The client's own submissions for their invoices. */
export async function listMySubmissions(userId: string) {
  return getDb().select().from(schema.paymentSubmission).where(eq(schema.paymentSubmission.userId, userId)).orderBy(desc(schema.paymentSubmission.createdAt));
}

/** Admin accepts: the invoice is marked paid through the payment method adapter. */
export async function acceptSubmission(adminId: string, id: string) {
  const db = getDb();
  const sub = (await db.select().from(schema.paymentSubmission).where(eq(schema.paymentSubmission.id, id)).limit(1))[0];
  if (!sub || sub.status !== "pending") return { ok: false as const, error: "not_pending" as const };
  const method = sub.methodId ? (await db.select().from(schema.paymentMethod).where(eq(schema.paymentMethod.id, sub.methodId)).limit(1))[0] : null;
  const adapter = getPaymentMethod("manual");
  if (!adapter) return { ok: false as const, error: "no_adapter" as const };
  const settled = await adapter.settle(adminId, sub.invoiceId, { kind: method?.kind ?? "other", reference: sub.reference ?? undefined });
  if (!settled.ok) return { ok: false as const, error: settled.error };
  await db.update(schema.paymentSubmission).set({ status: "accepted", decidedAt: new Date() }).where(eq(schema.paymentSubmission.id, id));
  await logAudit(adminId, "payment.accept", id, sub.invoiceId);
  return { ok: true as const };
}

export async function rejectSubmission(adminId: string, id: string, reason: string) {
  const why = reason.trim().slice(0, 300);
  if (!why) return { ok: false as const, error: "reason_required" as const };
  const rows = await getDb()
    .update(schema.paymentSubmission)
    .set({ status: "rejected", rejectReason: why, decidedAt: new Date() })
    .where(and(eq(schema.paymentSubmission.id, id), eq(schema.paymentSubmission.status, "pending")))
    .returning({ invoiceId: schema.paymentSubmission.invoiceId });
  if (rows.length === 0) return { ok: false as const, error: "not_pending" as const };
  await logAudit(adminId, "payment.reject", id, why);
  return { ok: true as const };
}

// --- Overdue invoices and optional email reminders (item 3) ---

export async function listOverdueInvoices(now = new Date()) {
  return getDb()
    .select({
      id: schema.invoice.id,
      number: schema.invoice.number,
      reference: schema.invoice.reference,
      amount: schema.invoice.amount,
      currency: schema.invoice.currency,
      dueAt: schema.invoice.dueAt,
      remindedAt: schema.invoice.remindedAt,
      clientName: schema.user.name,
      clientEmail: schema.user.email,
    })
    .from(schema.invoice)
    .innerJoin(schema.user, eq(schema.invoice.userId, schema.user.id))
    .where(and(eq(schema.invoice.status, "open"), lt(schema.invoice.dueAt, now)))
    .orderBy(asc(schema.invoice.dueAt));
}

/**
 * Emails a reminder for each overdue invoice not reminded in the last 7 days.
 * Does nothing when email is not configured (the feature is off by default).
 */
export async function sendOverdueReminders(adminId: string, opts: { transport?: EmailTransport; now?: Date } = {}) {
  if (!opts.transport && !isEmailConfigured()) return { ok: false as const, error: "email_off" as const };
  const now = opts.now ?? new Date();
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
  const due = (await listOverdueInvoices(now)).filter((i) => !i.remindedAt || i.remindedAt < weekAgo);
  let sent = 0;
  for (const inv of due) {
    try {
      const r = await sendEmail(
        {
          to: inv.clientEmail,
          subject: `Payment reminder ${inv.reference ?? ""}`.trim(),
          text: `Hello ${inv.clientName}, invoice ${inv.reference ?? `INV-${inv.number}`} for ${inv.amount} ${inv.currency} is overdue. Please pay and mark it as paid in your billing page.`,
        },
        opts.transport,
      );
      if (r.sent) {
        await getDb().update(schema.invoice).set({ remindedAt: now }).where(eq(schema.invoice.id, inv.id));
        sent++;
      }
    } catch {
      // keep going; the invoice stays eligible
    }
  }
  if (sent > 0) await logAudit(adminId, "invoice.reminders", "overdue", `sent=${sent}`);
  return { ok: true as const, sent, eligible: due.length };
}

