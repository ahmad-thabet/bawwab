"use server";

import { revalidatePath } from "next/cache";
import QRCode from "qrcode";

import { requireAdminAllow2faSetup } from "@/server/guards";
import { setSetting } from "@/server/services/admin";

/** QR image (data URL) for the authenticator setup link. Admin only; nothing is stored. */
export async function qrForUriAction(uri: string): Promise<string> {
  await requireAdminAllow2faSetup();
  if (!uri.startsWith("otpauth://totp/")) return "";
  return QRCode.toDataURL(uri, { margin: 1, width: 220 });
}

/** Require two-factor for every admin. Only an admin who has it on can set this. */
export async function setRequire2faAction(on: boolean): Promise<{ ok: boolean }> {
  const admin = await requireAdminAllow2faSetup();
  if (on && !admin.twoFactorEnabled) return { ok: false };
  await setSetting(admin.id, "require_admin_2fa", on ? "true" : "false");
  revalidatePath("/admin/security");
  return { ok: true };
}
