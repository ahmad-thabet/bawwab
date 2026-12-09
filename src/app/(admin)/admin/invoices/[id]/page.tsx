import Link from "next/link";
import { notFound } from "next/navigation";

import { requireAdmin } from "@/server/guards";
import { formatAmount, getInvoice, invoiceNumber } from "@/server/services/billing";

import { PrintButton } from "./print-button";

export const dynamic = "force-dynamic";

const methodLabel: Record<string, string> = {
  bank_transfer: "Bank transfer",
  wallet: "Wallet transfer",
  cash: "Cash",
  other: "Other",
};

export default async function InvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const detail = await getInvoice(id);
  if (!detail) notFound();
  const { invoice: inv, payment } = detail;
  return (
    <main className="mx-auto max-w-2xl p-6 print:p-0">
      <div className="flex items-center justify-between print:hidden">
        <Link href="/admin/invoices" className="text-sm font-medium text-stone-500 transition hover:text-brand-700">
          Back to invoices
        </Link>
        <PrintButton />
      </div>

      <article className="mt-4 rounded-lg border border-stone-200 p-8 print:mt-0 print:border-0">
        <header className="flex items-baseline justify-between border-b border-stone-200 pb-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Bawwab</h1>
            <p className="text-sm text-stone-500">Invitation service</p>
          </div>
          <div className="text-end">
            <p className="text-lg font-semibold">{invoiceNumber(inv.number)}</p>
            <p className="text-sm text-stone-500">
              {inv.createdAt.toLocaleDateString()}
            </p>
          </div>
        </header>

        <section className="mt-6">
          <h2 className="text-sm font-semibold text-stone-500">Billed to</h2>
          <p className="mt-1 font-medium">{detail.clientName}</p>
          <p className="text-sm text-stone-600">{detail.clientEmail}</p>
        </section>

        <table className="mt-6 w-full text-sm">
          <thead>
            <tr className="border-b border-stone-200 text-start text-stone-500">
              <th className="py-2 text-start font-medium">Item</th>
              <th className="py-2 text-end font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-stone-100">
              <td className="py-2">
                {detail.packageName
                  ? `${detail.packageName} package subscription`
                  : (inv.note ?? "Manual payment")}
              </td>
              <td className="py-2 text-end">
                {formatAmount(inv.amount, inv.currency)}
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td className="py-3 font-semibold">Total</td>
              <td className="py-3 text-end font-semibold">
                {formatAmount(inv.amount, inv.currency)}
              </td>
            </tr>
          </tfoot>
        </table>

        {inv.note && detail.packageName && (
          <p className="mt-2 text-sm text-stone-600">Note: {inv.note}</p>
        )}

        <footer className="mt-8 border-t border-stone-200 pt-4 text-sm text-stone-600">
          {inv.status === "paid" && payment ? (
            <p>
              Paid {inv.paidAt?.toLocaleDateString()} via{" "}
              {methodLabel[payment.method] ?? payment.method}
              {payment.reference && ` (ref ${payment.reference})`}.
            </p>
          ) : inv.status === "void" ? (
            <p>This invoice is void.</p>
          ) : (
            <p>Payment due by bank or wallet transfer.</p>
          )}
        </footer>
      </article>
    </main>
  );
}
