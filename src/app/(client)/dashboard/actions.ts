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
  redirect(`/dashboard?error=${result.error}`);
}

/** The signed-in client asks the operator for a bigger package. */
export async function requestUpgradeAction() {
  const user = await requireUser();
  const { requestUpgrade } = await import("@/server/services/upgrades");
  await requestUpgrade(user.id);
}
