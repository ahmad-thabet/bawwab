import Link from "next/link";

import { requireUser } from "@/server/guards";
import { listTemplateSettings } from "@/server/services/admin";
import { listEvents } from "@/server/services/events";
import { getUsage } from "@/server/services/packages";
import { listTemplates, templateName } from "@/templates";

import { createEventAction } from "./actions";
import { SignOutButton } from "./sign-out-button";

export const dynamic = "force-dynamic";

const inputClass =
  "mt-1 block w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none";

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
    <main className="mx-auto max-w-3xl p-6">
      <div className="flex items-baseline justify-between">
        <h1 className="text-2xl font-bold">Your events</h1>
        <SignOutButton />
      </div>
      {error && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {ERROR_MESSAGES[error] ?? "Something went wrong."}
        </p>
      )}
      {usage && (
        <p className="mt-4 text-sm text-neutral-600">
          Package: <span className="font-medium">{usage.packageName}</span>
          <span className="ms-3">
            Events: {usage.eventsUsed} / {usage.maxEvents}
          </span>
          {usage.maxTotalGuests != null && (
            <span className="ms-3">
              Guests: {usage.guestsUsed} / {usage.maxTotalGuests}
            </span>
          )}
        </p>
      )}
      <section className="mt-6 rounded-lg border border-neutral-200 p-4">
        <h2 className="text-lg font-semibold">New event</h2>
        <form action={createEventAction} className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="title" className="text-sm font-medium">Title</label>
            <input id="title" name="title" required className={inputClass} />
          </div>
          <div>
            <label htmlFor="templateKey" className="text-sm font-medium">Template</label>
            <select id="templateKey" name="templateKey" className={inputClass}>
              {templates.map((t) => (
                <option key={t.manifest.key} value={t.manifest.key}>
                  {templateName(t, "en")}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="locale" className="text-sm font-medium">Language</label>
            <select id="locale" name="locale" className={inputClass}>
              <option value="en">English</option>
              <option value="ar">العربية</option>
            </select>
          </div>
          <button
            type="submit"
            className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white sm:col-span-2"
          >
            Create event
          </button>
        </form>
      </section>
      <ul className="mt-6 space-y-2">
        {events.length === 0 && (
          <li className="text-neutral-500">No events yet.</li>
        )}
        {events.map((event) => (
          <li key={event.id}>
            <Link
              href={`/events/${event.id}`}
              className="flex items-center justify-between rounded-lg border border-neutral-200 p-4 hover:border-neutral-400"
            >
              <span className="font-medium">{event.title}</span>
              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs">
                {event.status}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
