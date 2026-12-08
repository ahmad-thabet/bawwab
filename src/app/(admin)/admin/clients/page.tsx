import Link from "next/link";

import { requireAdmin } from "@/server/guards";
import { listClients } from "@/server/services/admin";
import { getEffectivePackage, listPackages } from "@/server/services/packages";

import { ClientForm } from "./client-form";
import { ClientRow } from "./client-row";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  await requireAdmin();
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
    <main className="mx-auto max-w-4xl p-6">
      <p className="text-sm">
        <Link href="/admin" className="text-neutral-500 underline">
          Back to admin
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-bold">Clients</h1>
      <section className="mt-6 rounded-lg border border-neutral-200 p-4">
        <h2 className="font-semibold">New client</h2>
        <ClientForm />
      </section>
      <ul className="mt-6 space-y-2">
        {clients.length === 0 && (
          <li className="text-neutral-500">No clients yet.</li>
        )}
        {clients.map((client) => (
          <ClientRow
            key={client.id}
            client={client}
            packageName={subs.get(client.id) ?? null}
            packages={packages.map((p) => ({ id: p.id, name: p.name }))}
          />
        ))}
      </ul>
    </main>
  );
}
