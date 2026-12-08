"use server";

import { updateEvent } from "@/server/services/events";
import { requireUser } from "@/server/guards";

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
}): Promise<SaveState> {
  const user = await requireUser();
  const result = await updateEvent({
    id: input.id,
    ownerId: user.id,
    title: input.title,
    locale: input.locale,
    content: input.content,
    rsvpEnabled: input.rsvpEnabled,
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
