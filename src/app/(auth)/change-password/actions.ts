"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAuth } from "@/server/auth";
import { getSessionUser } from "@/server/guards";
import { clearMustChangePassword } from "@/server/services/admin";

export type ChangePasswordState = { error?: string };

export async function changePasswordAction(
  _prev: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const currentPassword = String(formData.get("current") ?? "");
  const newPassword = String(formData.get("password") ?? "");
  if (newPassword.length < 8) return { error: "The password must be at least 8 characters." };
  if (newPassword !== String(formData.get("confirm") ?? "")) {
    return { error: "The two passwords do not match." };
  }
  if (newPassword === currentPassword) {
    return { error: "Choose a password different from the temporary one." };
  }
  try {
    await getAuth().api.changePassword({
      headers: await headers(),
      body: { currentPassword, newPassword, revokeOtherSessions: true },
    });
  } catch {
    return { error: "The current password is not correct." };
  }
  await clearMustChangePassword(user.id);
  redirect(user.role === "admin" ? "/admin" : "/dashboard");
}
