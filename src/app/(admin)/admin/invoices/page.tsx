import Link from "next/link";

import { getT } from "@/i18n/server";
import { requireAdmin } from "@/server/guards";
import { listInvoices } from "@/server/services/billing";

import { InvoiceRowItem } from "./invoice-row";

export const dynamic = "force-dynamic";

export default async function InvoicesPage() {
  await requireAdmin();
  const { t } = await getT();
  const a = t.app.admin;
  const invoices = await listInvoices();
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <p className="text-sm">
        <Link href="/admin" className="text-sm font-medium text-stone-500 transition hover:text-brand-700">
          {a.back}
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-bold">{a.invoicesTitle}</h1>
      <p className="mt-1 text-sm text-stone-600">
        {a.invoicesIntro}{" "}
        <Link href="/admin/clients" className="font-medium text-brand-700 hover:underline">
          {a.clients}
        </Link>
      </p>
      <ul className="mt-6 space-y-2">
        {invoices.length === 0 && (
          <li className="text-stone-500">{a.noInvoices}</li>
        )}
        {invoices.map((row) => (
          <InvoiceRowItem key={row.invoice.id} row={row} />
        ))}
      </ul>
    </main>
  );
}
