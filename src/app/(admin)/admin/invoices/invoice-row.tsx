"use client";

import Link from "next/link";
import { useState } from "react";

import type { InvoiceRow } from "@/server/services/billing";
import { formatAmount, invoiceNumber } from "@/lib/billing";

import { markPaidAction, voidInvoiceAction } from "./actions";

const btn = "rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-semibold text-stone-700 transition hover:border-brand-400 hover:text-brand-800";

const statusStyle: Record<string, string> = {
  open: "bg-amber-100 text-amber-800",
  paid: "bg-green-100 text-green-800",
  void: "bg-stone-200 text-stone-600",
};

export function InvoiceRowItem({ row }: { row: InvoiceRow }) {
  const [message, setMessage] = useState<string | null>(null);
  const inv = row.invoice;
  return (
    <li className="rounded-lg border border-stone-200 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link
            href={`/admin/invoices/${inv.id}`}
            className="font-medium text-brand-700 hover:underline"
          >
            {invoiceNumber(inv.number)}
          </Link>
          <span className="ms-2 text-sm text-stone-600">
            {row.clientName} ({row.clientEmail})
          </span>
          <span className="ms-2 text-sm">{formatAmount(inv.amount, inv.currency)}</span>
          {row.packageName && (
            <span className="ms-2 rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-800">
              {row.packageName}
            </span>
          )}
          <span
            className={`ms-2 rounded-full px-2 py-0.5 text-xs ${statusStyle[inv.status]}`}
          >
            {inv.status}
          </span>
        </div>
        {inv.status === "open" && (
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              className={btn}
              onClick={async () => {
                const method = window.prompt(
                  "Payment method: bank_transfer, wallet, cash or other",
                  "bank_transfer",
                );
                if (!method) return;
                const reference =
                  window.prompt("Transfer reference (optional):") ?? "";
                const result = await markPaidAction(inv.id, method.trim(), reference);
                setMessage(
                  result.error ?? "Marked paid; the client's package was updated.",
                );
              }}
            >
              Mark paid
            </button>
            <button
              type="button"
              className={btn}
              onClick={async () => {
                if (!window.confirm(`Void ${invoiceNumber(inv.number)}?`)) return;
                const result = await voidInvoiceAction(inv.id);
                setMessage(result.error ?? "Voided.");
              }}
            >
              Void
            </button>
          </div>
        )}
      </div>
      <p className="mt-1 text-xs text-stone-500">
        Created {inv.createdAt.toLocaleString()}
        {inv.paidAt && ` · paid ${inv.paidAt.toLocaleString()}`}
        {inv.note && ` · ${inv.note}`}
      </p>
      {message && <p className="mt-1 text-xs text-stone-500">{message}</p>}
    </li>
  );
}
