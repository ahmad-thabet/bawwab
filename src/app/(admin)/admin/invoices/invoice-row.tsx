"use client";

import Link from "next/link";
import { useState } from "react";

import { adminError } from "@/i18n/admin-errors";
import { useI18n } from "@/i18n/provider";
import { fmt, formatDateTime } from "@/i18n/format";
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
  const { t, locale } = useI18n();
  const a = t.app.admin;
  const [message, setMessage] = useState<string | null>(null);
  const inv = row.invoice;
  return (
    <li className="rounded-lg border border-stone-200 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link
            href={`/admin/invoices/${inv.id}`}
            className="inline-flex min-h-11 items-center font-medium text-brand-700 hover:underline sm:min-h-0"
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
            {inv.status === "open" ? a.statusOpen : inv.status === "paid" ? a.statusPaid : a.statusVoid}
          </span>
        </div>
        {inv.status === "open" && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={btn}
              onClick={async () => {
                const method = window.prompt(
                  a.promptMethod,
                  "bank_transfer",
                );
                if (!method) return;
                const reference =
                  window.prompt(a.promptRef) ?? "";
                const result = await markPaidAction(inv.id, method.trim(), reference);
                setMessage(result.error ? adminError(t, result.error) : a.markedPaid);
              }}
            >
              {a.markPaid}
            </button>
            <button
              type="button"
              className={btn}
              onClick={async () => {
                if (!window.confirm(fmt(a.confirmVoid, { number: invoiceNumber(inv.number) }))) return;
                const result = await voidInvoiceAction(inv.id);
                setMessage(result.error ? adminError(t, result.error) : a.voided);
              }}
            >
              {a.void}
            </button>
          </div>
        )}
      </div>
      <p className="mt-1 text-xs text-stone-500">
        {fmt(a.created, { when: formatDateTime(inv.createdAt, locale) })}
        {inv.paidAt && ` · ${fmt(a.paidOn, { when: formatDateTime(inv.paidAt, locale) })}`}
        {inv.note && ` · ${inv.note}`}
      </p>
      {message && <p className="mt-1 text-xs text-stone-500">{message}</p>}
    </li>
  );
}
