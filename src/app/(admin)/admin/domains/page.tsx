import Link from "next/link";

import { requireAdmin } from "@/server/guards";
import { listClients } from "@/server/services/admin";
import { listCustomDomains, listEventTargets } from "@/server/services/domains";
import { isVercelConfigured } from "@/server/vercel";

import { DomainForm, DomainRow } from "./domain-components";

export const dynamic = "force-dynamic";

export default async function DomainsPage() {
  await requireAdmin();
  const [domains, events, clients] = await Promise.all([
    listCustomDomains(),
    listEventTargets(),
    listClients(),
  ]);
  return (
    <main className="mx-auto max-w-4xl p-6">
      <p className="text-sm">
        <Link href="/admin" className="text-neutral-500 underline">
          Back to admin
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-bold">Custom domains</h1>
      <p className="mt-1 text-sm text-neutral-600">
        Map a domain to an event, or to a client (their latest published
        event). Verified domains render the invitation on their own host.
      </p>
      <section className="mt-6 rounded-lg border border-neutral-200 p-4">
        <h2 className="font-semibold">New domain</h2>
        <DomainForm
          events={events}
          clients={clients.map((c) => ({ id: c.id, name: c.name }))}
          vercelConfigured={isVercelConfigured()}
        />
      </section>
      <ul className="mt-6 space-y-2">
        {domains.length === 0 && (
          <li className="text-neutral-500">No domains yet.</li>
        )}
        {domains.map((d) => (
          <DomainRow key={d.id} domain={d} />
        ))}
      </ul>
    </main>
  );
}
