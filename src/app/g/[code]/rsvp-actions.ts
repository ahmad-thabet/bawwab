"use server";

import { submitRsvp } from "@/server/services/rsvp";

export type RsvpFormState = {
  error?: "not_available" | "rsvp_disabled" | "deadline_passed" | "invalid_input";
  saved?: boolean;
};

export async function submitRsvpAction(
  code: string,
  _prev: RsvpFormState,
  formData: FormData,
): Promise<RsvpFormState> {
  const status = String(formData.get("status") ?? "");
  const partySizeRaw = String(formData.get("partySize") ?? "");
  const result = await submitRsvp(code, {
    status: status as "yes" | "no",
    partySize: partySizeRaw ? Number(partySizeRaw) : undefined,
    note: String(formData.get("note") ?? ""),
  });
  if (!result.ok) return { error: result.error };
  return { saved: true };
}
