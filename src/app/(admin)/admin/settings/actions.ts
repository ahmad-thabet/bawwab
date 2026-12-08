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
  // Self-signup (plan v0.3.0): off by default; a trial package is
  // required before signups can actually happen.
  await setSetting(
    admin.id,
    "signup_enabled",
    formData.get("signup_enabled") === "on" ? "true" : "false",
  );
  const trialPackageId = String(formData.get("trial_package_id") ?? "").trim();
  await setSetting(admin.id, "trial_package_id", trialPackageId);
  const dailyCap = String(formData.get("signup_daily_cap") ?? "").trim();
  if (dailyCap && (!Number.isInteger(Number(dailyCap)) || Number(dailyCap) < 1)) {
    return { error: "Daily signup cap must be a positive number." };
  }
  await setSetting(admin.id, "signup_daily_cap", dailyCap);
  revalidatePath("/admin/settings");
  return { ok: true };
}
