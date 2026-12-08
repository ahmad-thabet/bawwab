import Link from "next/link";
import { notFound } from "next/navigation";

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
  const appUrl = process.env.APP_URL ?? "";
  return (
    <main className="mx-auto max-w-4xl p-6">
      <p className="text-sm">
        <Link href={`/events/${event.id}`} className="text-neutral-500 underline">
          Back to editor
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-bold">Guests - {event.title}</h1>
      <p className="mt-1 text-sm text-neutral-600">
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
          <span className="ms-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">
            Publish the event before sharing links
          </span>
        )}
      </p>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-neutral-200 p-4">
          <h2 className="font-semibold">Add a guest</h2>
          <AddGuestForm eventId={id} />
        </section>
        <section className="rounded-lg border border-neutral-200 p-4">
          <h2 className="font-semibold">Import</h2>
          <ImportForm eventId={id} />
        </section>
      </div>
      <div className="mt-6 flex items-center justify-between">
        <h2 className="font-semibold">Guest list</h2>
        <a
          href={`/events/${id}/guests/export`}
          className="text-sm text-neutral-600 underline"
        >
          Export links (CSV)
        </a>
      </div>
      <ul className="mt-3 space-y-2">
        {guests.length === 0 && <li className="text-neutral-500">No guests yet.</li>}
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
