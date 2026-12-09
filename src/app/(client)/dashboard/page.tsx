import Link from "next/link";

import {
  badgeNeutral,
  badgeSuccess,
  buttonPrimary,
  cardClass,
  EmptyState,
  inputClass,
  labelClass,
  PageHeader,
} from "@/components/ui";
import { fmt } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { requireUser } from "@/server/guards";
import { listTemplateSettings } from "@/server/services/admin";
import { listEvents } from "@/server/services/events";
import { getUsage } from "@/server/services/packages";
import { listTemplates, templateName } from "@/templates";

import { usageLevel, worstLevel } from "@/lib/usage";
import { hasOpenUpgradeRequest } from "@/server/services/upgrades";

import { createEventAction } from "./actions";
import { UpgradeBanner } from "./upgrade-banner";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const { t, locale } = await getT();
  const d = t.app.dashboard;
  const errorMessages: Record<string, string> = {
    unknown_template: d.errUnknownTemplate,
    template_not_allowed: d.errTemplateNotAllowed,
    limit_exceeded: d.errLimit,
    no_subscription: d.errNoSubscription,
  };
  const { error } = await searchParams;
  const events = await listEvents(user.id);
  const templateSettings = await listTemplateSettings();
  const templates = listTemplates().filter(
    (tpl) => templateSettings[tpl.manifest.key] ?? true,
  );
  const usage = await getUsage(user.id);
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <PageHeader
        title={d.title}
        subtitle={
          user.role === "admin" ? (
            <>{d.adminSubtitle}</>
          ) : (
            usage && (
            <>
              {d.package} <span className="font-medium text-stone-700">{usage.packageName}</span>
              <span className="ms-3">
                {fmt(d.eventsUsage, { used: usage.eventsUsed, max: usage.maxEvents })}
              </span>
              {usage.maxTotalGuests != null && (
                <span className="ms-3">
                  {fmt(d.guestsUsage, { used: usage.guestsUsed, max: usage.maxTotalGuests })}
                </span>
              )}
            </>
            )
          )
        }
      />
      {usage && user.role !== "admin" && (
        <UpgradeBanner
          level={worstLevel([
            usageLevel(usage.eventsUsed, usage.maxEvents),
            usageLevel(usage.guestsUsed, usage.maxTotalGuests),
          ])}
          alreadyRequested={await hasOpenUpgradeRequest(user.id)}
        />
      )}
      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMessages[error] ?? d.errGeneric}
        </p>
      )}
      <section className={`${cardClass} mt-6`}>
        <h2 className="font-semibold">{d.newEvent}</h2>
        <form action={createEventAction} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="title" className={labelClass}>{d.fieldTitle}</label>
            <input id="title" name="title" required className={inputClass} />
          </div>
          <div>
            <label htmlFor="templateKey" className={labelClass}>{d.fieldTemplate}</label>
            <select id="templateKey" name="templateKey" className={inputClass}>
              {templates.map((tpl) => (
                <option key={tpl.manifest.key} value={tpl.manifest.key}>
                  {templateName(tpl, locale)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="locale" className={labelClass}>{d.fieldLanguage}</label>
            <select id="locale" name="locale" defaultValue={locale} className={inputClass}>
              <option value="en">English</option>
              <option value="ar">العربية</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <button type="submit" className={buttonPrimary}>
              {d.createEvent}
            </button>
          </div>
        </form>
      </section>
      {events.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title={d.emptyTitle}
            hint={d.emptyHint}
          />
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {events.map((event) => (
            <li key={event.id}>
              <Link
                href={`/events/${event.id}`}
                className={`${cardClass} flex items-center justify-between transition hover:border-brand-300 hover:shadow-md`}
              >
                <span className="font-medium">{event.title}</span>
                <span className={event.status === "published" ? badgeSuccess : badgeNeutral}>
                  {event.status === "published" ? d.statusPublished : event.status === "draft" ? d.statusDraft : d.statusUnpublished}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-8 text-sm">
        <a href="/dashboard/export" download className="text-brand-700 underline">
          {d.exportData}
        </a>
      </p>
    </main>
  );
}
