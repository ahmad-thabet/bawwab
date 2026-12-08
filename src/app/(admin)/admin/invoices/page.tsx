import Link from "next/link";

import { requireAdmin } from "@/server/guards";
import { listInvoices } from "@/server/services/billing";

import { InvoiceRowItem } from "./invoice-row";

export const dynamic = "force-dynamic";

export default async function InvoicesPage() {
  await requireAdmin();
  const invoices = await listInvoices();
  return (
    <main className="mx-auto max-w-4xl p-6">
      <p className="text-sm">
        <Link href="/admin" className="text-neutral-500 underline">
          Back to admin
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-bold">Invoices</h1>
      <p className="mt-1 text-sm text-neutral-600">
        Manual payments (bank or wallet transfer). Create invoices from the{" "}
        <Link href="/admin/clients" className="underline">
          Clients
        </Link>{" "}
        page; marking one paid applies its package to the client.
      </p>
      <ul className="mt-6 space-y-2">
        {invoices.length === 0 && (
          <li className="text-neutral-500">No invoices yet.</li>
        )}
        {invoices.map((row) => (
          <InvoiceRowItem key={row.invoice.id} row={row} />
        ))}
      </ul>
    </main>
  );
}
