"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/server/guards";
import {
  addCustomDomain,
  removeCustomDomain,
  verifyCustomDomain,
} from "@/server/services/domains";

export type DomainFormState = { error?: string; ok?: boolean };

export async function addDomainAction(
  _prev: DomainFormState,
  formData: FormData,
): Promise<DomainFormState> {
  const admin = await requireAdmin();
  const host = String(formData.get("host") ?? "");
  const target = String(formData.get("target") ?? "");
  const [kind, id] = target.split(":", 2);
  if (!host.trim() || !id || (kind !== "event" && kind !== "client")) {
    return { error: "A host and a target (event or client) are required." };
  }
  const result = await addCustomDomain(admin.id, {
    host,
    eventId: kind === "event" ? id : null,
    clientId: kind === "client" ? id : null,
  });
  if (!result.ok) {
    return {
      error:
        result.error === "host_taken"
          ? "That host is already registered."
          : result.error === "bad_host"
            ? "That does not look like a domain name."
            : result.error === "provider"
              ? "The domain provider rejected it."
              : "Pick an event or a client.",
    };
  }
  revalidatePath("/admin/domains");
  return { ok: true };
}

export async function verifyDomainAction(id: string): Promise<DomainFormState> {
  const admin = await requireAdmin();
  const result = await verifyCustomDomain(admin.id, id);
  if (!result.ok) {
    return { error: "Verification failed. Is the DNS pointing here?" };
  }
  revalidatePath("/admin/domains");
  return { ok: true };
}

export async function removeDomainAction(id: string): Promise<DomainFormState> {
  const admin = await requireAdmin();
  await removeCustomDomain(admin.id, id);
  revalidatePath("/admin/domains");
  return { ok: true };
}
