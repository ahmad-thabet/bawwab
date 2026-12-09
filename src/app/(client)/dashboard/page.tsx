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
import { requireUser } from "@/server/guards";
import { listTemplateSettings } from "@/server/services/admin";
import { listEvents } from "@/server/services/events";
import { getUsage } from "@/server/services/packages";
import { listTemplates, templateName } from "@/templates";

import { createEventAction } from "./actions";

export const dynamic = "force-dynamic";

const ERROR_MESSAGES: Record<string, string> = {
  unknown_template: "Unknown template.",
  template_not_allowed: "Your package does not include that template.",
  limit_exceeded: "You have reached your package limit.",
  no_subscription:
    "Your package has expired. Existing links keep working, but creating new content is blocked.",
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const { error } = await searchParams;
  const events = await listEvents(user.id);
  const templateSettings = await listTemplateSettings();
  const templates = listTemplates().filter(
    (t) => templateSettings[t.manifest.key] ?? true,
  );
  const usage = await getUsage(user.id);
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <PageHeader
        title="Your events"
        subtitle={
          user.role === "admin" ? (
            <>Admin account: no package limits. Create events here.</>
          ) : (
            usage && (
            <>
              Package <span className="font-medium text-stone-700">{usage.packageName}</span>
              <span className="ms-3">
                Events {usage.eventsUsed} / {usage.maxEvents}
              </span>
              {usage.maxTotalGuests != null && (
                <span className="ms-3">
                  Guests {usage.guestsUsed} / {usage.maxTotalGuests}
                </span>
              )}
            </>
            )
          )
        }
      />
      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {ERROR_MESSAGES[error] ?? "Something went wrong."}
        </p>
      )}
      <section className={`${cardClass} mt-6`}>
        <h2 className="font-semibold">New event</h2>
        <form action={createEventAction} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="title" className={labelClass}>Title</label>
            <input id="title" name="title" required className={inputClass} />
          </div>
          <div>
            <label htmlFor="templateKey" className={labelClass}>Template</label>
            <select id="templateKey" name="templateKey" className={inputClass}>
              {templates.map((t) => (
                <option key={t.manifest.key} value={t.manifest.key}>
                  {templateName(t, "en")}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="locale" className={labelClass}>Language</label>
            <select id="locale" name="locale" className={inputClass}>
              <option value="en">English</option>
              <option value="ar">العربية</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <button type="submit" className={buttonPrimary}>
              Create event
            </button>
          </div>
        </form>
      </section>
      {events.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No events yet"
            hint="Create your first event above to get a shareable invitation link."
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
                  {event.status}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
