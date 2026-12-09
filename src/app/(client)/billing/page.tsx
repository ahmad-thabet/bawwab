import { fmt, formatDate } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { getDb, schema } from "@/server/db";
import { requireUser } from "@/server/guards";
import { formatAmount } from "@/server/services/billing";
import { listMySubmissions, listPaymentMethods } from "@/server/services/payments";
import { desc, eq } from "drizzle-orm";

import { submitPaymentAction } from "./actions";

export const dynamic = "force-dynamic";

const input = "w-full rounded-md border border-stone-300 px-2 py-1.5 text-sm";

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ note?: string }>;
}) {
  const user = await requireUser();
  const { t, locale } = await getT();
  const p = t.app.pay;
  const { note } = await searchParams;
  const [invoices, methods, subs] = await Promise.all([
    getDb().select().from(schema.invoice).where(eq(schema.invoice.userId, user.id)).orderBy(desc(schema.invoice.createdAt)),
    listPaymentMethods(true),
    listMySubmissions(user.id),
  ]);
  const notes = p.clientNotes as Record<string, string>;
  const status = p.status as Record<string, string>;
  const ar = locale === "ar";
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold">{p.clientTitle}</h1>
      {note && notes[note] && (
        <p role="status" className="mt-3 rounded-md bg-stone-100 px-3 py-2 text-sm">{notes[note]}</p>
      )}
      <ul className="mt-6 space-y-4">
        {invoices.length === 0 && <li className="text-stone-500">{p.noInvoices}</li>}
        {invoices.map((inv) => {
          const mine = subs.filter((s) => s.invoiceId === inv.id);
          const pending = mine.some((s) => s.status === "pending");
          const rejected = mine.find((s) => s.status === "rejected");
          return (
            <li key={inv.id} className="rounded-lg border border-stone-200 p-4">
              <p className="font-medium">
                {inv.reference} · {formatAmount(inv.amount, inv.currency)} · {status[inv.status]}
              </p>
              {inv.status === "open" && (
                <>
                  <p className="mt-1 text-sm text-stone-600">
                    {fmt(p.quoteRef, { ref: inv.reference ?? "" })}
                    {inv.dueAt && ` ${fmt(p.dueOn, { when: formatDate(inv.dueAt, locale) })}`}
                  </p>
                  <ul className="mt-3 space-y-2 text-sm">
                    {methods.map((m) => (
                      <li key={m.id}>
                        <strong>{ar ? m.nameAr : m.nameEn}</strong>
                        <p className="whitespace-pre-line text-stone-700">{ar ? m.instructionsAr : m.instructionsEn}</p>
                      </li>
                    ))}
                  </ul>
                  {pending ? (
                    <p className="mt-3 text-sm font-medium">{p.waiting}</p>
                  ) : (
                    <form action={submitPaymentAction} className="mt-3 space-y-2">
                      {rejected?.rejectReason && (
                        <p className="text-sm text-red-700">{fmt(p.rejectedWhy, { reason: rejected.rejectReason })}</p>
                      )}
                      <input type="hidden" name="invoiceId" value={inv.id} />
                      <label className="block text-xs text-stone-600">
                        {p.method}
                        <select name="methodId" className={input}>
                          <option value="">-</option>
                          {methods.map((m) => (
                            <option key={m.id} value={m.id}>{ar ? m.nameAr : m.nameEn}</option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-xs text-stone-600">
                        {p.yourRef}
                        <input name="reference" maxLength={120} className={input} />
                      </label>
                      <label className="block text-xs text-stone-600">
                        {p.receipt}
                        <input name="receipt" type="file" accept="image/jpeg,image/png,image/webp" className={input} />
                      </label>
                      <button className="rounded-md bg-brand-700 px-3 py-1.5 text-sm font-medium text-white">{p.iPaid}</button>
                    </form>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
