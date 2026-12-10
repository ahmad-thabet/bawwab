import { PageHeader } from "@/components/ui";
import { getT } from "@/i18n/server";
import { formatDateTime, fmt } from "@/i18n/format";
import { requireAdmin } from "@/server/guards";
import { listAuditLog, usageOverview } from "@/server/services/admin";
import { listOpenUpgradeRequests, operatorOverview } from "@/server/services/upgrades";

import { HandleUpgrade } from "./handle-upgrade";

export const dynamic = "force-dynamic";

const card = "rounded-2xl border border-stone-200 bg-white p-4 shadow-card sm:p-5";

const statNumber = "font-display text-2xl sm:text-3xl font-bold text-brand-800";

export default async function AdminPage() {
  const user = await requireAdmin();
  const overview = await usageOverview();
  const audit = await listAuditLog(20);
  const op = await operatorOverview();
  const requests = await listOpenUpgradeRequests();
  const { t, locale } = await getT();
  const a = t.app.admin;
  const o = t.app.operator;
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <PageHeader title={a.title} subtitle={fmt(a.signedInAs, { name: user.name })} />
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <div className={card}>
          <p className={statNumber}>{overview.clients}</p>
          <p className="text-sm text-stone-600">{a.clients}</p>
        </div>
        <div className={card}>
          <p className={statNumber}>{overview.events}</p>
          <p className="text-sm text-stone-600">{a.events}</p>
        </div>
        <div className={card}>
          <p className={statNumber}>{overview.guests}</p>
          <p className="text-sm text-stone-600">{a.guests}</p>
        </div>
        <div className={card}>
          <p className={statNumber}>{overview.opens}</p>
          <p className="text-sm text-stone-600">{a.opens}</p>
        </div>
      </div>
      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <section className={card}>
          <h2 className="font-semibold">{o.upgradeRequests}</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {requests.length === 0 && <li className="text-stone-500">{o.none}</li>}
            {requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {r.name} <span className="text-stone-400">{r.email}</span>
                </span>
                <HandleUpgrade id={r.id} />
              </li>
            ))}
          </ul>
        </section>
        <section className={card}>
          <h2 className="font-semibold">{o.nearLimit}</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {op.nearLimit.length === 0 && <li className="text-stone-500">{o.none}</li>}
            {op.nearLimit.map((c) => (
              <li key={c.id}>
                {c.name} <span className="text-stone-400">{c.email}</span>{" "}
                <span className="font-medium">{c.level === "full" ? o.levelFull : o.levelWarn}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className={card}>
          <h2 className="font-semibold">{o.expiring}</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {op.expiring.length === 0 && <li className="text-stone-500">{o.none}</li>}
            {op.expiring.map((s) => (
              <li key={s.userId}>
                {s.name} <span className="text-stone-400">{s.email}</span> - {formatDateTime(new Date(s.endsAt), locale)}
              </li>
            ))}
          </ul>
        </section>
        <section className={card}>
          <h2 className="font-semibold">{o.paidPerMonth}</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {op.paid.length === 0 && <li className="text-stone-500">{o.none}</li>}
            {op.paid.map((p) => (
              <li key={`${p.month}-${p.currency}`}>
                {p.month}: {fmt(o.paidLine, { n: p.count, total: p.total, currency: p.currency })}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <h2 className="mt-8 font-semibold">{a.recent}</h2>
      <ul className="mt-2 space-y-1 text-sm">
        {audit.length === 0 && <li className="text-stone-500">{a.noActions}</li>}
        {audit.map((row) => (
          <li key={row.id} className="text-stone-700">
            <span className="text-stone-400">
              {formatDateTime(row.createdAt, locale)}
            </span>{" "}
            <span className="font-medium">
              {(a.audit as Record<string, string>)[row.action] ?? row.action}
            </span>{" "}
            <span className="font-mono text-xs">{row.target}</span>
            {row.detail ? ` (${row.detail})` : ""}
          </li>
        ))}
      </ul>
    </main>
  );
}
