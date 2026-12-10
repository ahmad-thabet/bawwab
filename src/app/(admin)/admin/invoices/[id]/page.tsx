import Link from "next/link";
import { notFound } from "next/navigation";

import { fmt, formatDate } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { requireAdmin } from "@/server/guards";
import { formatAmount, getInvoice, invoiceNumber } from "@/server/services/billing";

import { PrintButton } from "./print-button";

export const dynamic = "force-dynamic";

export default async function InvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { t, locale } = await getT();
  const a = t.app.admin;
  const methodLabel = a as unknown as Record<string, string>;
  const { id } = await params;
  const detail = await getInvoice(id);
  if (!detail) notFound();
  const { invoice: inv, payment } = detail;
  return (
    <main className="mx-auto w-full max-w-2xl p-4 sm:p-6 print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href="/admin/invoices" className="text-sm font-medium text-stone-500 transition hover:text-brand-700">
          {a.backInvoices}
        </Link>
        <PrintButton />
      </div>

      <article className="mt-4 rounded-lg border border-stone-200 p-4 sm:p-8 print:mt-0 print:border-0">
        <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-stone-200 pb-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Bawwab</h1>
            <p className="text-sm text-stone-500">{a.billTitle}</p>
          </div>
          <div className="text-end">
            <p className="text-lg font-semibold">{invoiceNumber(inv.number)}</p>
            <p className="text-sm text-stone-500">
              {formatDate(inv.createdAt, locale)}
            </p>
          </div>
        </header>

        <section className="mt-6">
          <h2 className="text-sm font-semibold text-stone-500">{a.billedTo}</h2>
          <p className="mt-1 font-medium">{detail.clientName}</p>
          <p className="text-sm text-stone-600">{detail.clientEmail}</p>
        </section>

        <table className="mt-6 w-full text-sm">
          <thead>
            <tr className="border-b border-stone-200 text-start text-stone-500">
              <th className="py-2 text-start font-medium">{a.item}</th>
              <th className="py-2 text-end font-medium">{a.amount}</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-stone-100">
              <td className="py-2 pe-3">
                {detail.packageName
                  ? fmt(a.packageSub, { name: detail.packageName })
                  : (inv.note ?? a.manualPayment)}
              </td>
              <td className="py-2 text-end">
                {formatAmount(inv.amount, inv.currency)}
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td className="py-3 font-semibold">{a.total}</td>
              <td className="py-3 text-end font-semibold">
                {formatAmount(inv.amount, inv.currency)}
              </td>
            </tr>
          </tfoot>
        </table>

        {inv.note && detail.packageName && (
          <p className="mt-2 text-sm text-stone-600">{fmt(a.note, { note: inv.note })}</p>
        )}

        <footer className="mt-8 border-t border-stone-200 pt-4 text-sm text-stone-600">
          {inv.status === "paid" && payment ? (
            <p>
              {fmt(a.paidVia, {
                when: inv.paidAt ? formatDate(inv.paidAt, locale) : "",
                method: methodLabel[payment.method] ?? payment.method,
              })}
              {payment.reference && ` ${fmt(a.ref, { ref: payment.reference })}`}.
            </p>
          ) : inv.status === "void" ? (
            <p>{a.isVoid}</p>
          ) : (
            <p>
              {a.due}
              {inv.reference && ` ${fmt(a.ref, { ref: inv.reference })}.`}
            </p>
          )}
        </footer>
      </article>
    </main>
  );
}
