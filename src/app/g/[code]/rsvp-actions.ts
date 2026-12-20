"use server";

import { headers } from "next/headers";

import { clientIpFromHeaders, consumeRateLimit } from "@/server/rate-limit";
import { submitRsvp } from "@/server/services/rsvp";

export type RsvpFormState = {
  error?:
    | "not_available"
    | "rsvp_disabled"
    | "deadline_passed"
    | "invalid_input"
    | "rate_limited";
  saved?: boolean;
  confirmedStatus?: "yes" | "no";
  revision?: number;
};

export async function submitRsvpAction(
  code: string,
  prev: RsvpFormState,
  formData: FormData,
): Promise<RsvpFormState> {
  const headerList = await headers();
  const ip = clientIpFromHeaders((name) => headerList.get(name));
  const { allowed } = await consumeRateLimit(`rsvp:${ip}:${code}`, 60, 10);
  // Fails closed: if the limiter's database is down, RSVP writes pause.
  if (!allowed) return { error: "rate_limited" };
  const status = String(formData.get("status") ?? "");
  const partySizeRaw = String(formData.get("partySize") ?? "");
  const result = await submitRsvp(code, {
    status: status as "yes" | "no",
    partySize: partySizeRaw ? Number(partySizeRaw) : undefined,
    note: String(formData.get("note") ?? ""),
  });
  if (!result.ok) return { error: result.error };
  return { saved: true, confirmedStatus: result.rsvp.status === "yes" ? "yes" : "no", revision: (prev.revision ?? 0) + 1 };
}
