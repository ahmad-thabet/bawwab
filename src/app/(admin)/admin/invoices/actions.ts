"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/server/guards";
import {
  createInvoice,
  markInvoicePaid,
  voidInvoice,
} from "@/server/services/billing";

import type { AdminFormState } from "../clients/actions";

const METHODS = ["bank_transfer", "wallet", "cash", "other"] as const;

export async function createInvoiceAction(
  _prev: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  const packageId = String(formData.get("packageId") ?? "") || null;
  const amount = Number.parseInt(String(formData.get("amount") ?? ""), 10);
  const currency = String(formData.get("currency") ?? "ILS").trim() || "ILS";
  const note = String(formData.get("note") ?? "");
  if (!userId || !Number.isInteger(amount) || amount < 0) {
    return { error: "A client and a whole-number amount are required." };
  }
  const result = await createInvoice(admin.id, {
    userId,
    packageId,
    amount,
    currency,
    note,
  });
  if (!result.ok) {
    return { error: result.error === "not_found" ? "Client not found." : "Invalid invoice." };
  }
  revalidatePath("/admin/clients");
  revalidatePath("/admin/invoices");
  return { ok: true };
}

export async function markPaidAction(
  invoiceId: string,
  method: string,
  reference: string,
): Promise<AdminFormState> {
  const admin = await requireAdmin();
  if (!METHODS.includes(method as (typeof METHODS)[number])) {
    return { error: "Unknown payment method." };
  }
  const result = await markInvoicePaid(
    admin.id,
    invoiceId,
    { method: method as (typeof METHODS)[number], reference },
  );
  if (!result.ok) {
    return { error: result.error === "not_found" ? "Invoice not found." : "Invoice is not open." };
  }
  revalidatePath("/admin/invoices");
  revalidatePath("/admin/clients");
  return { ok: true };
}

export async function voidInvoiceAction(invoiceId: string): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await voidInvoice(admin.id, invoiceId);
  if (!result.ok) return { error: "Invoice is not open." };
  revalidatePath("/admin/invoices");
  return { ok: true };
}
