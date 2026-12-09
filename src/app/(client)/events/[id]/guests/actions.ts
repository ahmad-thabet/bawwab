"use server";

import { revalidatePath } from "next/cache";

import { parseGuestCsv, parseGuestList } from "@/server/csv";
import { requireUser } from "@/server/guards";
import {
  addGuest,
  addGuests,
  deleteGuest,
  regenerateGuestCode,
  revokeGuest,
  unrevokeGuest,
} from "@/server/services/guests";

export type GuestErrorCode =
  | "event_not_found"
  | "guest_not_found"
  | "limit_exceeded"
  | "feature_disabled"
  | "no_subscription"
  | "name_required"
  | "too_large"
  | "no_rows";

/** Errors are codes; the client shows them in the user's language. */
export type GuestFormState = { error?: GuestErrorCode | "generic"; imported?: number };

function friendlyError(code: string): GuestErrorCode | "generic" {
  const known = ["event_not_found", "guest_not_found", "limit_exceeded", "feature_disabled", "no_subscription"];
  return known.includes(code) ? (code as GuestErrorCode) : "generic";
}

export async function addGuestAction(
  eventId: string,
  formData: FormData,
): Promise<GuestFormState> {
  const user = await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "name_required" };
  const result = await addGuest(eventId, user.id, {
    name,
    group: String(formData.get("group") ?? "").trim() || undefined,
    notes: String(formData.get("notes") ?? "").trim() || undefined,
  });
  if (!result.ok) return { error: friendlyError(result.error) };
  revalidatePath(`/events/${eventId}/guests`);
  return {};
}

export async function importGuestsAction(
  eventId: string,
  mode: "paste" | "csv",
  text: string,
): Promise<GuestFormState> {
  const user = await requireUser();
  if (text.length > 500_000) return { error: "too_large" };
  const rows = mode === "csv" ? parseGuestCsv(text).rows : parseGuestList(text);
  if (rows.length === 0) return { error: "no_rows" };
  const result = await addGuests(eventId, user.id, rows);
  if (!result.ok) return { error: friendlyError(result.error) };
  revalidatePath(`/events/${eventId}/guests`);
  return { imported: result.count };
}

async function guestOp(
  eventId: string,
  guestId: string,
  op: typeof revokeGuest,
) {
  const user = await requireUser();
  await op(guestId, eventId, user.id);
  revalidatePath(`/events/${eventId}/guests`);
}

export async function revokeGuestAction(eventId: string, guestId: string) {
  return guestOp(eventId, guestId, revokeGuest);
}

export async function unrevokeGuestAction(eventId: string, guestId: string) {
  return guestOp(eventId, guestId, unrevokeGuest);
}

export async function regenerateGuestAction(eventId: string, guestId: string) {
  return guestOp(eventId, guestId, regenerateGuestCode);
}

export async function deleteGuestAction(eventId: string, guestId: string) {
  const user = await requireUser();
  await deleteGuest(guestId, eventId, user.id);
  revalidatePath(`/events/${eventId}/guests`);
}
