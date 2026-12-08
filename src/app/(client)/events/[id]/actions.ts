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
}): Promise<SaveState> {
  const user = await requireUser();
  const result = await updateEvent({
    id: input.id,
    ownerId: user.id,
    title: input.title,
    locale: input.locale,
    content: input.content,
  });
  if (!result.ok) {
    return { status: "error", error: result.error };
  }
  return { status: "saved" };
}
