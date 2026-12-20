"use server";

import { updateEvent } from "@/server/services/events";
import { uploadImage } from "@/server/services/uploads";
import { headers } from "next/headers";
import { confirmAdminMutation, type AdminProof } from "@/server/admin-confirmation";
import { requireAdmin, requireUser } from "@/server/guards";
import { consumeRateLimit } from "@/server/rate-limit";

export type SaveState = {
  status: "idle" | "saved" | "error";
  error?: string;
};

export async function saveEventAction(input: {
  id: string;
  title: string;
  locale: string;
  content: unknown;
  rsvpEnabled?: boolean;
  rsvpDeadline?: string | null;
  maxPartySize?: number | null;
  timeZone?: string | null;
  messageEn?: string | null;
  messageAr?: string | null;
}): Promise<SaveState> {
  const user = await requireUser();
  const result = await updateEvent({
    id: input.id,
    ownerId: user.id,
    title: input.title,
    locale: input.locale,
    content: input.content,
    rsvpEnabled: input.rsvpEnabled,
    timeZone: input.timeZone,
    messageEn: input.messageEn,
    messageAr: input.messageAr,
    rsvpDeadline:
      input.rsvpDeadline === undefined
        ? undefined
        : input.rsvpDeadline
          ? new Date(`${input.rsvpDeadline}T23:59:59Z`)
          : null,
    maxPartySize:
      input.maxPartySize === undefined
        ? undefined
        : input.maxPartySize && input.maxPartySize >= 1
          ? Math.min(100, Math.floor(input.maxPartySize))
          : null,
  });
  if (!result.ok) {
    return { status: "error", error: result.error };
  }
  return { status: "saved" };
}

export async function publishEventAction(id: string): Promise<SaveState> {
  const user = await requireUser();
  const { publishEvent } = await import("@/server/services/publish");
  const result = await publishEvent(id, user.id);
  return result.ok
    ? { status: "saved" }
    : { status: "error", error: result.error };
}

export async function unpublishEventAction(id: string): Promise<SaveState> {
  const user = await requireUser();
  const { unpublishEvent } = await import("@/server/services/publish");
  const result = await unpublishEvent(id, user.id);
  return result.ok
    ? { status: "saved" }
    : { status: "error", error: result.error };
}

/** Uploads one image for an event (plan v0.2.0). Ownership, package flag,
 * type, size and storage budget are enforced in the uploads service. */
export async function uploadImageAction(
  eventId: string,
  formData: FormData,
): Promise<{ url?: string; error?: string }> {
  // `error` is a code; the editor shows it in the user's language.
  const user = await requireUser();
  // Fails closed: 20 uploads per minute per user.
  const { allowed } = await consumeRateLimit(`upload:${user.id}`, 60, 20);
  if (!allowed) return { error: "too_many" };
  const file = formData.get("file");
  if (!(file instanceof File)) return { error: "choose_file" };
  const data = new Uint8Array(await file.arrayBuffer());
  const result = await uploadImage(user.id, eventId, { data, mime: file.type });
  if (!result.ok) return { error: result.error };
  return { url: result.upload.url };
}

/** Permanently deletes the event with its guests and images (v0.8.0). */
export async function deleteEventAction(id: string, proof?: AdminProof): Promise<SaveState> {
  const user = await requireUser();
  const { deleteEventAndData } = await import("@/server/services/privacy");
  if (user.role === "admin") {
    const admin = await requireAdmin();
    const result = await confirmAdminMutation(admin, await headers(), proof, () => deleteEventAndData(id, admin.id));
    return result === "ok" ? { status: "saved" } : { status: "error", error: result };
  }
  const ok = await deleteEventAndData(id, user.id);
  return ok ? { status: "saved" } : { status: "error", error: "not_found" };
}
