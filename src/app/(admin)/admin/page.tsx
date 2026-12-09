import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/server/guards";
import { listAuditLog, usageOverview } from "@/server/services/admin";

export const dynamic = "force-dynamic";

const card = "rounded-2xl border border-stone-200 bg-white p-5 shadow-card";

const statNumber = "font-display text-3xl font-bold text-brand-800";

export default async function AdminPage() {
  const user = await requireAdmin();
  const overview = await usageOverview();
  const audit = await listAuditLog(20);
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <PageHeader title="Admin" subtitle={`Signed in as ${user.name}.`} />
      <div className="mt-6 grid gap-4 sm:grid-cols-4">
        <div className={card}>
          <p className={statNumber}>{overview.clients}</p>
          <p className="text-sm text-stone-600">Clients</p>
        </div>
        <div className={card}>
          <p className={statNumber}>{overview.events}</p>
          <p className="text-sm text-stone-600">Events</p>
        </div>
        <div className={card}>
          <p className={statNumber}>{overview.guests}</p>
          <p className="text-sm text-stone-600">Guests</p>
        </div>
        <div className={card}>
          <p className={statNumber}>{overview.opens}</p>
          <p className="text-sm text-stone-600">Opens</p>
        </div>
      </div>
      <h2 className="mt-8 font-semibold">Recent admin actions</h2>
      <ul className="mt-2 space-y-1 text-sm">
        {audit.length === 0 && <li className="text-stone-500">No actions yet.</li>}
        {audit.map((row) => (
          <li key={row.id} className="text-stone-700">
            <span className="text-stone-400">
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
