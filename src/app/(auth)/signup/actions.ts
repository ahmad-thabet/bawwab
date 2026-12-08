"use server";

import { signUpClient } from "@/server/services/signup";

export type SignupFormState = { error?: string; ok?: boolean };

export async function signupAction(
  _prev: SignupFormState,
  formData: FormData,
): Promise<SignupFormState> {
  const result = await signUpClient({
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    locale: String(formData.get("locale") ?? "en"),
  });
  if (!result.ok) return { error: result.message };
  return { ok: true };
}
