import Link from "next/link";

import { getT } from "@/i18n/server";
import { requireAdmin } from "@/server/guards";
import { listClients } from "@/server/services/admin";
import { getEffectivePackage, listPackages } from "@/server/services/packages";

import { ClientForm } from "./client-form";
import { ClientRow } from "./client-row";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const admin = await requireAdmin();
  const { t } = await getT();
  const a = t.app.admin;
  const [clients, packages] = await Promise.all([listClients(), listPackages()]);
  const subs = new Map(
    await Promise.all(
      clients.map(async (c) => {
        const effective = await getEffectivePackage(c.id);
        return [c.id, effective?.pkg.name ?? null] as const;
      }),
    ),
  );
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <p className="text-sm">
        <Link href="/admin" className="text-sm font-medium text-stone-500 transition hover:text-brand-700">
          {a.back}
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-bold">{a.clientsTitle}</h1>
      <section className="mt-6 rounded-lg border border-stone-200 p-4">
        <h2 className="font-semibold">{a.newClient}</h2>
        <ClientForm />
      </section>
      <ul className="mt-6 space-y-2">
        {clients.length === 0 && (
          <li className="text-stone-500">{a.noClients}</li>
        )}
        {clients.map((client) => (
          <ClientRow
            key={client.id}
            client={client}
            allowTwoFactor={admin.twoFactorEnabled}
            packageName={subs.get(client.id) ?? null}
            packages={packages.map((p) => ({ id: p.id, name: p.name }))}
          />
        ))}
      </ul>
    </main>
  );
}
