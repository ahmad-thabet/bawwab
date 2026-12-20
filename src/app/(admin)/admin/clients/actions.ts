"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { getMessages, isLocale } from "@/i18n";
import { requestAppUrl } from "@/server/app-url";
import { confirmAdminMutation, type AdminProof, type ConfirmationResult } from "@/server/admin-confirmation";
import { requireAdmin } from "@/server/guards";
import { isEmailConfigured, sendEmail } from "@/server/email";
import {
  createClient,
  listClients,
  resetClientPassword,
  getUserEmail,
  setClientDisabled,
  logAudit,
} from "@/server/services/admin";
import { issueInvite } from "@/server/services/invites";
import { assignPackage, listPackages } from "@/server/services/packages";

export type AdminFormState = {
  error?: string;
  ok?: boolean;
  /** One-time invite link, shown to the admin once. */
  inviteUrl?: string;
  /** Prepared WhatsApp message (no number; the admin picks the chat). */
  whatsappUrl?: string;
  emailed?: boolean;
  emailFailed?: boolean;
};

function format(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}

/** Issues an invite and delivers it: link for the admin, email if configured. */
async function inviteResult(
  adminId: string,
  user: { id: string; name: string; email: string; locale: string },
): Promise<AdminFormState> {
  const { token } = await issueInvite(user.id);
  const url = `${await requestAppUrl()}/invite/${token}`;
  const locale = isLocale(user.locale) ? user.locale : "en";
  const t = getMessages(locale).invite;
  const values = { name: user.name, url };
  await logAudit(adminId, "client.invite", user.id, user.email);
  let emailed = false;
  let emailFailed = false;
  if (isEmailConfigured()) {
    try {
      await sendEmail({
        to: user.email,
        subject: t.emailSubject,
        text: format(t.emailBody, values),
      });
      emailed = true;
    } catch {
      emailFailed = true;
    }
  }
  return {
    ok: true,
    inviteUrl: url,
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(format(t.whatsapp, values))}`,
    emailed,
    emailFailed,
  };
}

export async function createClientAction(
  _prev: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const locale = String(formData.get("locale") ?? "en");
  if (!name || !email) return { error: "name_email_required" };
  // Fallback only: an admin-chosen temporary password, changed at first login.
  const password = String(formData.get("password") ?? "");
  if (password && password.length < 8) {
    return { error: "password_short" };
  }
  const result = await createClient(admin.id, {
    name,
    email,
    locale,
    password: password || undefined,
  });
  if (!result.ok || !result.user) {
    return { error: result.ok === false && result.error === "email_taken" ? "email_taken" : "generic" };
  }
  revalidatePath("/admin/clients");
  if (password) return { ok: true };
  return inviteResult(admin.id, result.user);
}

/** New invite link for a client who has not set a password yet (or lost the link). */
export async function reinviteAction(userId: string): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const email = await getUserEmail(userId);
  if (!email) return { error: "client_not_found" };
  const client = (await listClients()).find((c) => c.id === userId);
  if (!client) return { error: "client_not_found" };
  return inviteResult(admin.id, client);
}

export async function resetPasswordAction(
  userId: string,
  newPassword: string,
): Promise<AdminFormState> {
  const admin = await requireAdmin();
  if (newPassword.length < 8) {
    return { error: "password_short" };
  }
  const result = await resetClientPassword(admin.id, userId, newPassword);
  if (!result.ok) return { error: "client_not_found" };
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
  proof?: AdminProof,
): Promise<ConfirmationResult> {
  const admin = await requireAdmin();
  const apply = async () => (await setClientDisabled(admin.id, userId, disabled)).ok;
  const result = disabled
    ? await confirmAdminMutation(admin, await headers(), proof, apply)
    : await apply() ? "ok" : "failed";
  if (result === "ok") revalidatePath("/admin/clients");
  return result;
}

export async function assignPackageAction(
  userId: string,
  packageId: string,
): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const packages = await listPackages();
  const pkg = packages.find((p) => p.id === packageId);
  if (!pkg) return { error: "package_not_found" };
  const endsAt = pkg.durationDays
    ? new Date(Date.now() + pkg.durationDays * 86_400_000)
    : undefined;
  await assignPackage(userId, packageId, endsAt);
  await logAudit(admin.id, "package.assign", userId, pkg.name);
  revalidatePath("/admin/clients");
  return { ok: true };
}
