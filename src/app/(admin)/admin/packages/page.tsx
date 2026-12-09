import Link from "next/link";

import { getT } from "@/i18n/server";
import { requireAdmin } from "@/server/guards";
import { listPackages } from "@/server/services/packages";

import { PackageForm } from "./package-form";
import { PackageRow } from "./package-row";

export const dynamic = "force-dynamic";

export default async function PackagesPage() {
  await requireAdmin();
  const { t } = await getT();
  const a = t.app.admin;
  const packages = await listPackages();
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <p className="text-sm">
        <Link href="/admin" className="text-sm font-medium text-stone-500 transition hover:text-brand-700">
          {a.back}
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-bold">{a.packagesTitle}</h1>
      <section className="mt-6 rounded-lg border border-stone-200 p-4">
        <h2 className="font-semibold">{a.newPackage}</h2>
        <PackageForm />
      </section>
      <ul className="mt-6 space-y-2">
        {packages.map((pkg) => (
          <PackageRow key={pkg.id} pkg={pkg} />
        ))}
      </ul>
    </main>
  );
}
