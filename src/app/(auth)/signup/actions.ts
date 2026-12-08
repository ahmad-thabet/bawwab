"use server";

import { getAuth } from "@/server/auth";
import { isEmailConfigured } from "@/server/email";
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
  // Email verification (plan v0.3.0): only possible when the operator
  // configured email; then login requires a verified address.
  if (isEmailConfigured()) {
    try {
      await getAuth().api.sendVerificationEmail({
        body: { email: String(formData.get("email") ?? "").trim().toLowerCase() },
      });
    } catch (error) {
      // The account exists; a failed verification email can be retried
      // from the sign-in flow.
      console.error("failed to send verification email", error);
    }
  }
  return { ok: true };
}
