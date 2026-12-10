import Link from "next/link";

import { fmt, formatDate } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { isEmailConfigured } from "@/server/email";
import { requireAdmin } from "@/server/guards";
import { formatAmount } from "@/server/services/billing";
import {
  listOverdueInvoices,
  listPaymentMethods,
  listPendingSubmissions,
} from "@/server/services/payments";

import {
  acceptSubmissionAction,
  deleteMethodAction,
  rejectSubmissionAction,
  saveMethodAction,
  sendRemindersAction,
} from "./actions";

export const dynamic = "force-dynamic";

const KINDS = ["bank_transfer", "wallet", "cash", "other"] as const;
const input = "w-full rounded-md border border-stone-300 px-2 py-1.5 text-sm";
const btn = "rounded-md border border-stone-300 px-3 py-1.5 text-sm font-medium hover:bg-stone-50";

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ note?: string }>;
}) {
  await requireAdmin();
  const { t, locale } = await getT();
  const p = t.app.pay;
  const { note } = await searchParams;
  const [methods, pending, overdue] = await Promise.all([
    listPaymentMethods(),
    listPendingSubmissions(),
    listOverdueInvoices(),
  ]);
  const notes = p.notes as Record<string, string>;
  const kindLabel = p.kinds as Record<string, string>;
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <Link href="/admin" className="text-sm font-medium text-stone-500 hover:text-brand-700">
        {t.app.admin.back}
      </Link>
      <h1 className="mt-2 text-2xl font-bold">{p.adminTitle}</h1>
      {note && notes[note] && (
        <p role="status" className="mt-3 rounded-md bg-stone-100 px-3 py-2 text-sm">
          {notes[note]}
        </p>
      )}

      <section className="mt-8" aria-labelledby="pending-h">
        <h2 id="pending-h" className="text-lg font-semibold">{p.pendingTitle}</h2>
        {pending.length === 0 && <p className="mt-2 text-sm text-stone-500">{p.nonePending}</p>}
        <ul className="mt-3 space-y-3">
          {pending.map((r) => (
            <li key={r.submission.id} className="rounded-lg border border-stone-200 p-4 text-sm">
              <p className="font-medium">
                {r.invoiceReference} · {formatAmount(r.amount, r.currency)} · {r.clientName}
              </p>
              <p className="text-stone-600">
                {r.methodNameEn ?? "-"}
                {r.submission.reference && ` · ${fmt(p.ref, { ref: r.submission.reference })}`} ·{" "}
                {formatDate(r.submission.createdAt, locale)}
              </p>
              {r.submission.receiptUrl && (
                <a href={r.submission.receiptUrl} target="_blank" rel="noreferrer" className="text-brand-700 underline">
                  {p.viewReceipt}
                </a>
              )}
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <form action={acceptSubmissionAction}>
                  <input type="hidden" name="id" value={r.submission.id} />
                  <button className={btn}>{p.markReceived}</button>
                </form>
                <form action={rejectSubmissionAction} className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
                  <input type="hidden" name="id" value={r.submission.id} />
                  <label className="min-w-0 flex-1 text-xs text-stone-600">
                    {p.reason}
                    <input name="reason" required maxLength={300} className={input} />
                  </label>
                  <button className={btn}>{p.reject}</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10" aria-labelledby="overdue-h">
        <h2 id="overdue-h" className="text-lg font-semibold">{p.overdueTitle}</h2>
        {overdue.length === 0 && <p className="mt-2 text-sm text-stone-500">{p.noneOverdue}</p>}
        <ul className="mt-3 space-y-1 text-sm">
          {overdue.map((i) => (
            <li key={i.id}>
              <Link href={`/admin/invoices/${i.id}`} className="font-medium text-brand-700 hover:underline">
                {i.reference}
              </Link>{" "}
              · {formatAmount(i.amount, i.currency)} · {i.clientName}
              {i.dueAt && ` · ${fmt(p.dueOn, { when: formatDate(i.dueAt, locale) })}`}
            </li>
          ))}
        </ul>
        {overdue.length > 0 && (
          <form action={sendRemindersAction} className="mt-3">
            <button className={btn} disabled={!isEmailConfigured()}>{p.sendReminders}</button>
            {!isEmailConfigured() && <span className="ms-2 text-xs text-stone-500">{p.emailOff}</span>}
          </form>
        )}
      </section>

      <section className="mt-10" aria-labelledby="methods-h">
        <h2 id="methods-h" className="text-lg font-semibold">{p.methodsTitle}</h2>
        <p className="mt-1 text-sm text-stone-600">{p.methodsIntro}</p>
        <div className="mt-3 space-y-4">
          {[...methods, null].map((m) => (
            <form key={m?.id ?? "new"} action={saveMethodAction} className="space-y-2 rounded-lg border border-stone-200 p-4">
              {m && <input type="hidden" name="id" value={m.id} />}
              <div className="grid gap-2 sm:grid-cols-3">
                <label className="text-xs text-stone-600">
                  {p.kind}
                  <select name="kind" defaultValue={m?.kind ?? "bank_transfer"} className={input}>
                    {KINDS.map((k) => (
                      <option key={k} value={k}>{kindLabel[k]}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-stone-600">
                  {p.nameEn}
                  <input name="nameEn" required defaultValue={m?.nameEn} maxLength={80} className={input} />
                </label>
                <label className="text-xs text-stone-600">
                  {p.nameAr}
                  <input name="nameAr" required dir="rtl" defaultValue={m?.nameAr} maxLength={80} className={input} />
                </label>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="text-xs text-stone-600">
                  {p.instructionsEn}
                  <textarea name="instructionsEn" rows={3} defaultValue={m?.instructionsEn} maxLength={2000} className={input} />
                </label>
                <label className="text-xs text-stone-600">
                  {p.instructionsAr}
                  <textarea name="instructionsAr" rows={3} dir="rtl" defaultValue={m?.instructionsAr} maxLength={2000} className={input} />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-1 text-sm">
                  <input type="checkbox" name="enabled" defaultChecked={m?.enabled ?? true} /> {p.enabled}
                </label>
                <button className={btn}>{m ? p.saveMethod : p.createMethod}</button>
                {m && (
                  <button formAction={deleteMethodAction} formNoValidate className="text-sm text-red-700 underline">
                    {p.deleteMethod}
                  </button>
                )}
              </div>
            </form>
          ))}
        </div>
      </section>
    </main>
  );
}
