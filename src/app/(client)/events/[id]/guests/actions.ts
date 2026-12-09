"use server";

import { revalidatePath } from "next/cache";

import { CSV_MAX_ROWS, parseGuestCsv, parseGuestList } from "@/server/csv";
import { requireUser } from "@/server/guards";
import {
  addGuest,
  addGuests,
  createGroup,
  deleteGuest,
  deleteGroup,
  previewImport,
  renameGroup,
  setGuestMaxParty,
  updateGuest,
  setGuestsSent,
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
export type GuestFormState = {
  error?: GuestErrorCode | "generic" | "group_exists" | "group_not_found";
  imported?: number;
};

export type PreviewState = {
  error?: GuestFormState["error"];
  total?: number;
  rows?: { name: string; group?: string; notes?: string }[];
  /** Row problems as codes with the line number. */
  rowErrors?: { line: number; code: "missing_name" | "row_limit" }[];
  duplicates?: string[];
  remaining?: number | null;
  max?: number;
};

function friendlyError(code: string): GuestErrorCode | "generic" {
  const known = [
    "event_not_found",
    "guest_not_found",
    "limit_exceeded",
    "feature_disabled",
    "no_subscription",
    "name_required",
    "group_exists",
    "group_not_found",
  ];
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
    phone: String(formData.get("phone") ?? "").trim() || undefined,
    email: String(formData.get("email") ?? "").trim() || undefined,
    remindOptIn: formData.get("remindOptIn") === "on",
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

/** Parses an import and reports problems, duplicates and limits. Saves nothing. */
export async function previewImportAction(
  eventId: string,
  mode: "paste" | "csv",
  text: string,
): Promise<PreviewState> {
  const user = await requireUser();
  if (text.length > 500_000) return { error: "too_large" };
  const parsed = mode === "csv" ? parseGuestCsv(text) : { rows: parseGuestList(text), errors: [] };
  const rowErrors: NonNullable<PreviewState["rowErrors"]> = [];
  for (const message of parsed.errors) {
    // csv.ts reports "Line N: missing name." or "Stopped at ...".
    const m = /^Line (\d+):/.exec(message);
    rowErrors.push(m ? { line: Number(m[1]), code: "missing_name" } : { line: 0, code: "row_limit" });
  }
  if (parsed.rows.length === 0) return { error: "no_rows", rowErrors };
  const preview = await previewImport(eventId, user.id, parsed.rows);
  if (!preview) return { error: "event_not_found" };
  return {
    total: preview.total,
    rows: preview.rows,
    rowErrors,
    duplicates: preview.duplicates,
    remaining: preview.remaining,
    max: CSV_MAX_ROWS,
  };
}

export async function createGroupAction(eventId: string, name: string): Promise<GuestFormState> {
  const user = await requireUser();
  const result = await createGroup(eventId, user.id, name);
  if (!result.ok) return { error: friendlyError(result.error) };
  revalidatePath(`/events/${eventId}/guests`);
  return {};
}

export async function renameGroupAction(
  eventId: string,
  groupId: string,
  name: string,
): Promise<GuestFormState> {
  const user = await requireUser();
  const result = await renameGroup(groupId, eventId, user.id, name);
  if (!result.ok) return { error: friendlyError(result.error) };
  revalidatePath(`/events/${eventId}/guests`);
  return {};
}

export async function deleteGroupAction(eventId: string, groupId: string): Promise<GuestFormState> {
  const user = await requireUser();
  const result = await deleteGroup(groupId, eventId, user.id);
  if (!result.ok) return { error: friendlyError(result.error) };
  revalidatePath(`/events/${eventId}/guests`);
  return {};
}

export async function setSentAction(eventId: string, guestIds: string[], sent: boolean) {
  const user = await requireUser();
  await setGuestsSent(guestIds, eventId, user.id, sent);
  revalidatePath(`/events/${eventId}/guests`);
}

export async function setMaxPartyAction(eventId: string, guestId: string, value: string) {
  const user = await requireUser();
  const n = value.trim() === "" ? null : Number(value);
  await setGuestMaxParty(guestId, eventId, user.id, n);
  revalidatePath(`/events/${eventId}/guests`);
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

export async function setGuestGroupAction(
  eventId: string,
  guestId: string,
  name: string,
  group: string,
) {
  const user = await requireUser();
  await updateGuest(guestId, eventId, user.id, { name, group: group || undefined });
  revalidatePath(`/events/${eventId}/guests`);
}

export type EmailSendState = {
  error?: "email_off" | "not_found" | "rate_limited";
  sent?: number;
  failed?: number;
  skipped?: number;
  limitReached?: boolean;
};

/** Emails invitations to the given guests (only those with an address). */
export async function sendEmailInvitesAction(eventId: string, guestIds: string[]): Promise<EmailSendState> {
  const user = await requireUser();
  const { sendInvitations } = await import("@/server/services/mail");
  const { requestAppUrl } = await import("@/server/app-url");
  const r = await sendInvitations(eventId, user.id, guestIds, await requestAppUrl());
  revalidatePath(`/events/${eventId}/guests`);
  return r.ok ? { sent: r.sent, failed: r.failed, skipped: r.skipped, limitReached: r.limitReached } : { error: r.error };
}

/** Creates (or replaces) the door staff link. The URL is returned once. */
export async function createDoorLinkAction(eventId: string): Promise<{ url?: string; expiresAt?: string; error?: string }> {
  const user = await requireUser();
  const { createDoorLink } = await import("@/server/services/checkin");
  const { requestAppUrl } = await import("@/server/app-url");
  const r = await createDoorLink(eventId, user.id);
  if (!r) return { error: "not_found" };
  revalidatePath(`/events/${eventId}/guests`);
  return { url: `${await requestAppUrl()}/door/${r.token}`, expiresAt: r.expiresAt.toISOString() };
}

export async function revokeDoorLinkAction(eventId: string) {
  const user = await requireUser();
  const { revokeDoorLink } = await import("@/server/services/checkin");
  await revokeDoorLink(eventId, user.id);
  revalidatePath(`/events/${eventId}/guests`);
}
