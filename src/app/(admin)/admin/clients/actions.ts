"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/server/guards";
import { isEmailConfigured, sendEmail } from "@/server/email";
import {
  createClient,
  resetClientPassword,
  getUserEmail,
  setClientDisabled,
  logAudit,
} from "@/server/services/admin";
import { assignPackage, listPackages } from "@/server/services/packages";

export type AdminFormState = {
  error?: string;
  ok?: boolean;
  emailed?: boolean;
  emailFailed?: boolean;
};

export async function createClientAction(
  _prev: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const locale = String(formData.get("locale") ?? "en");
  if (!name || !email || password.length < 8) {
    return { error: "Name, email and a password of 8+ characters are required." };
  }
  const result = await createClient(admin.id, { name, email, password, locale });
  if (!result.ok) {
    return { error: result.error === "email_taken" ? "Email already in use." : "Failed." };
  }
  revalidatePath("/admin/clients");
  return { ok: true };
}

export async function resetPasswordAction(
  userId: string,
  newPassword: string,
): Promise<AdminFormState> {
  const admin = await requireAdmin();
  if (newPassword.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }
  const result = await resetClientPassword(admin.id, userId, newPassword);
  if (!result.ok) return { error: "Client not found." };
  // Optional email adapter (plan v0.2.0): when configured, email the new
  // temporary password to the client. Without config nothing changes.
  if (isEmailConfigured()) {
    const email = await getUserEmail(userId);
    if (email) {
      try {
        await sendEmail({
          to: email,
          subject: "Your Bawwab password was reset",
          text: `An administrator reset your Bawwab password. Your new temporary password is:\n\n${newPassword}\n\nSign in and keep it safe.`,
        });
        return { ok: true, emailed: true };
      } catch {
        return { ok: true, emailFailed: true };
      }
    }
  }
  return { ok: true };
}

export async function setDisabledAction(
  userId: string,
  disabled: boolean,
): Promise<void> {
  const admin = await requireAdmin();
  await setClientDisabled(admin.id, userId, disabled);
  revalidatePath("/admin/clients");
}

export async function assignPackageAction(
  userId: string,
  packageId: string,
): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const packages = await listPackages();
  const pkg = packages.find((p) => p.id === packageId);
  if (!pkg) return { error: "Package not found." };
  const endsAt = pkg.durationDays
    ? new Date(Date.now() + pkg.durationDays * 86_400_000)
    : undefined;
  await assignPackage(userId, packageId, endsAt);
  await logAudit(admin.id, "package.assign", userId, pkg.name);
  revalidatePath("/admin/clients");
  return { ok: true };
}
