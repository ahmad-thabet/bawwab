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

export type GuestFormState = { error?: string; imported?: number };

const ERROR_MESSAGES: Record<string, string> = {
  event_not_found: "Event not found.",
  guest_not_found: "Guest not found.",
  limit_exceeded: "You have reached your package's guest limit.",
  feature_disabled: "Your package does not include that feature.",
  no_subscription:
    "Your package has expired. Existing links keep working, but adding guests is blocked.",
};

function friendlyError(code: string): string {
  return ERROR_MESSAGES[code] ?? "Something went wrong.";
}

export async function addGuestAction(
  eventId: string,
  formData: FormData,
): Promise<GuestFormState> {
  const user = await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Name is required." };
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
  if (text.length > 500_000) return { error: "Input too large." };
  const rows = mode === "csv" ? parseGuestCsv(text).rows : parseGuestList(text);
  if (rows.length === 0) return { error: "No valid guest rows found." };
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
