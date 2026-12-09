import Link from "next/link";

import { requireAdmin } from "@/server/guards";
import { listAuditLog, usageOverview } from "@/server/services/admin";

import { SignOutButton } from "../../(client)/dashboard/sign-out-button";

export const dynamic = "force-dynamic";

const card = "rounded-lg border border-neutral-200 p-4";

export default async function AdminPage() {
  const user = await requireAdmin();
  const overview = await usageOverview();
  const audit = await listAuditLog(20);
  return (
    <main className="mx-auto max-w-4xl p-6">
      <div className="flex items-baseline justify-between">
        <h1 className="text-2xl font-bold">Admin</h1>
        <SignOutButton />
      </div>
      <p className="mt-1 text-sm text-neutral-600">Signed in as {user.name}.</p>
      <nav className="mt-4 flex flex-wrap gap-3 text-sm">
        <Link href="/admin/clients" className="underline">Clients</Link>
        <Link href="/admin/invoices" className="underline">Invoices</Link>
        <Link href="/admin/domains" className="underline">Domains</Link>
        <Link href="/admin/packages" className="underline">Packages</Link>
        <Link href="/admin/templates" className="underline">Templates</Link>
        <Link href="/admin/settings" className="underline">Settings</Link>
        <Link href="/dashboard" className="underline">Client view</Link>
      </nav>
      <div className="mt-6 grid gap-4 sm:grid-cols-4">
        <div className={card}>
          <p className="text-2xl font-bold">{overview.clients}</p>
          <p className="text-sm text-neutral-600">Clients</p>
        </div>
        <div className={card}>
          <p className="text-2xl font-bold">{overview.events}</p>
          <p className="text-sm text-neutral-600">Events</p>
        </div>
        <div className={card}>
          <p className="text-2xl font-bold">{overview.guests}</p>
          <p className="text-sm text-neutral-600">Guests</p>
        </div>
        <div className={card}>
          <p className="text-2xl font-bold">{overview.opens}</p>
          <p className="text-sm text-neutral-600">Opens</p>
        </div>
      </div>
      <h2 className="mt-8 font-semibold">Recent admin actions</h2>
      <ul className="mt-2 space-y-1 text-sm">
        {audit.length === 0 && <li className="text-neutral-500">No actions yet.</li>}
        {audit.map((row) => (
          <li key={row.id} className="text-neutral-700">
            <span className="text-neutral-400">
              {row.createdAt.toLocaleString()}
            </span>{" "}
            <span className="font-medium">{row.action}</span> on{" "}
            <span className="font-mono text-xs">{row.target}</span>
            {row.detail ? ` (${row.detail})` : ""}
          </li>
        ))}
      </ul>
    </main>
  );
}
