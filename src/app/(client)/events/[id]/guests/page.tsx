import Link from "next/link";
import { notFound } from "next/navigation";

import { badgeWarning, cardClass, PageHeader } from "@/components/ui";
import { requestAppUrl } from "@/server/app-url";
import { requireUser } from "@/server/guards";
import { getEvent } from "@/server/services/events";
import { guestStats, listGuests } from "@/server/services/guests";
import { listRsvps, rsvpStats } from "@/server/services/rsvp";

import { AddGuestForm, ImportForm } from "./guest-forms";
import { GuestRow } from "./guest-row";

export const dynamic = "force-dynamic";

export default async function GuestsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const event = await getEvent(id, user.id);
  if (!event) notFound();
  const guests = (await listGuests(id, user.id)) ?? [];
  const stats = await guestStats(id, user.id);
  const rsvps = event.rsvpEnabled ? ((await listRsvps(id, user.id)) ?? []) : [];
  const rsvpByGuest = new Map(rsvps.map((r) => [r.guest.id, r.rsvp]));
  const rsvpCounts = event.rsvpEnabled ? await rsvpStats(id, user.id) : null;
  const appUrl = await requestAppUrl();
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <p className="text-sm">
        <Link href={`/events/${event.id}`} className="text-stone-500 transition hover:text-brand-700">
          &larr; Back to editor
        </Link>
      </p>
      <div className="mt-2">
        <PageHeader title={`Guests - ${event.title}`} />
      </div>
      <p className="mt-1 text-sm text-stone-500">
        {stats?.total ?? 0} active guests
        {stats && stats.total > 0 && (
          <span className="ms-2">
            - {stats.opened} of {stats.total} opened
          </span>
        )}
        {rsvpCounts && (
          <span className="ms-2">
            - {rsvpCounts.yes} yes / {rsvpCounts.no} no ({rsvpCounts.seats} seats)
          </span>
        )}
        {event.status !== "published" && (
          <span className={`ms-2 ${badgeWarning}`}>Publish the event before sharing links</span>
        )}
      </p>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className={cardClass}>
          <h2 className="font-semibold">Add a guest</h2>
          <AddGuestForm eventId={id} />
        </section>
        <section className={cardClass}>
          <h2 className="font-semibold">Import</h2>
          <ImportForm eventId={id} />
        </section>
      </div>
      <div className="mt-6 flex items-center justify-between">
        <h2 className="font-semibold">Guest list</h2>
        <a
          href={`/events/${id}/guests/export`}
          className="text-sm font-medium text-stone-500 transition hover:text-brand-700"
        >
          Export links (CSV)
        </a>
      </div>
      <ul className="mt-3 space-y-2">
        {guests.length === 0 && <li className="text-stone-500">No guests yet.</li>}
        {guests.map((guest) => (
          <GuestRow
            key={guest.id}
            guest={guest}
            eventId={id}
            appUrl={appUrl}
            eventTitle={event.title}
            eventLocale={event.locale === "ar" ? "ar" : "en"}
            rsvp={rsvpByGuest.get(guest.id) ?? null}
          />
        ))}
      </ul>
    </main>
  );
}
