"use server";

import { redirect } from "next/navigation";

import { createFirstAdmin } from "@/server/services/setup";

export type SetupState = { error?: "setup_locked" | "invalid_token" | "signup_failed" };

export async function setupAction(
  _prev: SetupState,
  formData: FormData,
): Promise<SetupState> {
  const result = await createFirstAdmin({
    token: String(formData.get("token") ?? ""),
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (result.ok) redirect("/login?setup=done");
  return { error: result.error };
}
