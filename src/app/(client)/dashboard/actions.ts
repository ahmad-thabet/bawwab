"use server";

import { redirect } from "next/navigation";

import { requireUser } from "@/server/guards";
import { createEvent } from "@/server/services/events";

export async function createEventAction(formData: FormData) {
  const user = await requireUser();
  const result = await createEvent({
    ownerId: user.id,
    templateKey: String(formData.get("templateKey") ?? ""),
    title: String(formData.get("title") ?? ""),
    locale: String(formData.get("locale") ?? "en"),
  });
  if (result.ok) redirect(`/events/${result.event.id}`);
  redirect("/dashboard?error=unknown_template");
}
