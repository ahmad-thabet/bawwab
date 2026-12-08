"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/server/guards";
import { logAudit } from "@/server/services/admin";
import {
  createPackage,
  deletePackage,
  updatePackage,
} from "@/server/services/packages";

export type PackageFormState = { error?: string; ok?: boolean };

function readForm(formData: FormData) {
  return {
    name: String(formData.get("name") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim(),
    priceNote: String(formData.get("priceNote") ?? "").trim() || undefined,
    durationDays: Number(formData.get("durationDays")) || undefined,
    maxEvents: Number(formData.get("maxEvents")),
    maxGuestsPerEvent: Number(formData.get("maxGuestsPerEvent")),
    maxTotalGuests: Number(formData.get("maxTotalGuests")) || undefined,
    allowedTemplates: String(formData.get("allowedTemplates") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    personalLinks: formData.get("personalLinks") === "on",
    csvImport: formData.get("csvImport") === "on",
    rsvp: formData.get("rsvp") === "on",
    uploads: formData.get("uploads") === "on",
    // Entered in MB, stored in bytes.
    maxUploadBytes: Math.round(Number(formData.get("maxUploadMb")) * 1024 * 1024) || null,
  };
}

function validate(input: ReturnType<typeof readForm>): string | null {
  if (!input.name) return "Name is required.";
  if (!Number.isInteger(input.maxEvents) || input.maxEvents < 1) {
    return "Max events must be a positive number.";
  }
  if (!Number.isInteger(input.maxGuestsPerEvent) || input.maxGuestsPerEvent < 1) {
    return "Max guests per event must be a positive number.";
  }
  if (input.allowedTemplates.length === 0) {
    return "List at least one allowed template key.";
  }
  return null;
}

export async function createPackageAction(
  _prev: PackageFormState,
  formData: FormData,
): Promise<PackageFormState> {
  const admin = await requireAdmin();
  const input = readForm(formData);
  const error = validate(input);
  if (error) return { error };
  const pkg = await createPackage(input);
  await logAudit(admin.id, "package.create", pkg.id, pkg.name);
  revalidatePath("/admin/packages");
  return { ok: true };
}

export async function updatePackageAction(
  id: string,
  formData: FormData,
): Promise<PackageFormState> {
  const admin = await requireAdmin();
  const input = readForm(formData);
  const error = validate(input);
  if (error) return { error };
  const pkg = await updatePackage(id, input);
  if (!pkg) return { error: "Package not found." };
  await logAudit(admin.id, "package.update", id, pkg.name);
  revalidatePath("/admin/packages");
  return { ok: true };
}

export async function deletePackageAction(id: string): Promise<void> {
  const admin = await requireAdmin();
  await deletePackage(id);
  await logAudit(admin.id, "package.delete", id);
  revalidatePath("/admin/packages");
}
