import { getAuth } from "./auth";
import type { SessionUser } from "./guards";
import { consumeRateLimit } from "./rate-limit";

export type AdminProof = { method: "password" | "totp" | "backup"; value: string };
export type ConfirmationResult = "ok" | "invalid" | "limited" | "failed";

type Actor = Pick<SessionUser, "id" | "role" | "twoFactorEnabled">;

/** Fresh proof belongs to this operation only; no approval token is stored or reused. */
export async function confirmAdminMutation(
  actor: Actor,
  headers: Headers,
  proof: AdminProof | undefined,
  mutate: () => Promise<boolean>,
): Promise<ConfirmationResult> {
  if (actor.role !== "admin" || !proof || typeof proof.value !== "string" || !proof.value || proof.value.length > 1024) return "invalid";
  if (proof.method !== "password" && (!actor.twoFactorEnabled || !["totp", "backup"].includes(proof.method))) return "invalid";
  if (!(await consumeRateLimit(`admin-confirm:${actor.id}`, 60, 5)).allowed) return "limited";
  const api = getAuth().api;
  try {
    const session = await api.getSession({ headers });
    if (session?.user.id !== actor.id || session.user.disabled || session.user.role !== "admin") return "invalid";
    if (proof.method === "password") {
      if (!(await api.verifyPassword({ headers, body: { password: proof.value } })).status) return "invalid";
    } else {
      if (!session.user.twoFactorEnabled) return "invalid";
      const code = proof.value.trim();
      const verified = proof.method === "totp"
        ? await api.verifyTOTP({ headers, body: { code } })
        : await api.verifyBackupCode({ headers, body: { code, disableSession: true } });
      if (verified.user.id !== actor.id) return "invalid";
    }
  } catch {
    return "invalid";
  }
  return await mutate() ? "ok" : "failed";
}
