"use server";

import { headers } from "next/headers";

import { clientIpFromHeaders, consumeRateLimit } from "@/server/rate-limit";
import { acceptInvite } from "@/server/services/invites";

export type InviteFormState = {
  error?: "invalid" | "expired" | "used" | "too_short" | "mismatch" | "too_many";
  done?: boolean;
};

export async function acceptInviteAction(
  token: string,
  _prev: InviteFormState,
  formData: FormData,
): Promise<InviteFormState> {
  const headerList = await headers();
  const ip = clientIpFromHeaders((name) => headerList.get(name));
  // Fails closed: 20 attempts per 10 minutes per hashed IP.
  const { allowed } = await consumeRateLimit(`invite:${ip}`, 600, 20);
  if (!allowed) return { error: "too_many" };
  const password = String(formData.get("password") ?? "");
  if (password !== String(formData.get("confirm") ?? "")) return { error: "mismatch" };
  const result = await acceptInvite(token, password);
  if (!result.ok) return { error: result.error };
  return { done: true };
}
