"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdmin } from "@/server/guards";
import {
  acceptSubmission,
  deletePaymentMethod,
  rejectSubmission,
  savePaymentMethod,
  sendOverdueReminders,
} from "@/server/services/payments";

const text = (f: FormData, k: string) => String(f.get(k) ?? "");

function done(note: string): never {
  revalidatePath("/admin/payments");
  revalidatePath("/admin/invoices");
  redirect(`/admin/payments?note=${note}`);
}

export async function saveMethodAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = text(formData, "id") || undefined;
  const r = await savePaymentMethod(
    admin.id,
    {
      kind: text(formData, "kind"),
      nameEn: text(formData, "nameEn"),
      nameAr: text(formData, "nameAr"),
      instructionsEn: text(formData, "instructionsEn"),
      instructionsAr: text(formData, "instructionsAr"),
      enabled: formData.get("enabled") === "on",
    },
    id,
  );
  done(r.ok ? "saved" : "invalid");
}

export async function deleteMethodAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  await deletePaymentMethod(admin.id, text(formData, "id"));
  done("deleted");
}

export async function acceptSubmissionAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const r = await acceptSubmission(admin.id, text(formData, "id"));
  done(r.ok ? "accepted" : "invalid");
}

export async function rejectSubmissionAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const r = await rejectSubmission(admin.id, text(formData, "id"), text(formData, "reason"));
  done(r.ok ? "rejected" : "reason");
}

export async function sendRemindersAction(): Promise<void> {
  const admin = await requireAdmin();
  const r = await sendOverdueReminders(admin.id);
  done(r.ok ? `reminded` : "emailoff");
}
