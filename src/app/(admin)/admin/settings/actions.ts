"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/server/guards";
import { setSetting } from "@/server/services/admin";

export type SettingsFormState = { error?: string; ok?: boolean };

export async function saveSettingsAction(
  _prev: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  const admin = await requireAdmin();
  const siteName = String(formData.get("site_name") ?? "").trim();
  const logoUrl = String(formData.get("logo_url") ?? "").trim();
  const defaultLocale = String(formData.get("default_locale") ?? "en");
  if (!siteName) return { error: "Site name is required." };
  if (!["en", "ar"].includes(defaultLocale)) {
    return { error: "Default language must be en or ar." };
  }
  await setSetting(admin.id, "site_name", siteName);
  await setSetting(admin.id, "logo_url", logoUrl);
  await setSetting(admin.id, "default_locale", defaultLocale);
  revalidatePath("/admin/settings");
  return { ok: true };
}
