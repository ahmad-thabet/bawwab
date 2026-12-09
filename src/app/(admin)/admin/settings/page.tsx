import Link from "next/link";

import { getT } from "@/i18n/server";
import { requireAdmin } from "@/server/guards";
import { getSetting } from "@/server/services/admin";
import { listPackages } from "@/server/services/packages";

import { SettingsForm } from "./settings-form";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requireAdmin();
  const { t } = await getT();
  const a = t.app.admin;
  const [siteName, logoUrl, defaultLocale, signupEnabled, trialPackageId, signupDailyCap, packages] =
    await Promise.all([
      getSetting("site_name"),
      getSetting("logo_url"),
      getSetting("default_locale"),
      getSetting("signup_enabled"),
      getSetting("trial_package_id"),
      getSetting("signup_daily_cap"),
      listPackages(),
    ]);
  return (
    <main className="mx-auto max-w-2xl p-6">
      <p className="text-sm">
        <Link href="/admin" className="text-sm font-medium text-stone-500 transition hover:text-brand-700">
          {a.back}
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-bold">{a.settingsTitle}</h1>
      <SettingsForm
        siteName={siteName ?? "Bawwab"}
        logoUrl={logoUrl ?? ""}
        defaultLocale={defaultLocale ?? "en"}
        signupEnabled={signupEnabled === "true"}
        trialPackageId={trialPackageId ?? ""}
        signupDailyCap={signupDailyCap ?? ""}
        packages={packages.map((p) => ({ id: p.id, name: p.name }))}
      />
    </main>
  );
}
