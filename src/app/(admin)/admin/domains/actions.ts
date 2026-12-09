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
    return { error: "domain_fields" };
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
          ? "host_taken"
          : result.error === "bad_host"
            ? "bad_host"
            : result.error === "provider"
              ? "provider"
              : "pick_target",
    };
  }
  revalidatePath("/admin/domains");
  return { ok: true };
}

export async function verifyDomainAction(id: string): Promise<DomainFormState> {
  const admin = await requireAdmin();
  const result = await verifyCustomDomain(admin.id, id);
  if (!result.ok) {
    return { error: "verify_failed" };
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
