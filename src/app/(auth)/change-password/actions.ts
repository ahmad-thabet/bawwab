"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAuth } from "@/server/auth";
import { getSessionUser } from "@/server/guards";
import { clearMustChangePassword } from "@/server/services/admin";

export type ChangePasswordState = { error?: "short" | "mismatch" | "same" | "current" };

export async function changePasswordAction(
  _prev: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const currentPassword = String(formData.get("current") ?? "");
  const newPassword = String(formData.get("password") ?? "");
  if (newPassword.length < 8) return { error: "short" };
  if (newPassword !== String(formData.get("confirm") ?? "")) {
    return { error: "mismatch" };
  }
  if (newPassword === currentPassword) {
    return { error: "same" };
  }
  try {
    await getAuth().api.changePassword({
      headers: await headers(),
      body: { currentPassword, newPassword, revokeOtherSessions: true },
    });
  } catch {
    return { error: "current" };
  }
  await clearMustChangePassword(user.id);
  redirect(user.role === "admin" ? "/admin" : "/dashboard");
}
