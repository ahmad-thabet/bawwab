import Link from "next/link";
import { notFound } from "next/navigation";

import { badgeWarning, cardClass, PageHeader } from "@/components/ui";
import { fmt, plural } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { requestAppUrl } from "@/server/app-url";
import { requireUser } from "@/server/guards";
import { getEvent } from "@/server/services/events";
import { guestStats, listGroups, listGuests } from "@/server/services/guests";
import { listRsvps, rsvpStats } from "@/server/services/rsvp";

import { shareMessage } from "@/lib/share";

import { EmailPanel } from "./email-panel";
import { DoorPanel } from "./door-panel";
import { doorLinkStatus } from "@/server/services/checkin";
import { emailEnabled, emailStatusByGuest } from "@/server/services/mail";
import { BulkBar } from "./bulk-bar";
import { AddGuestForm, ImportForm } from "./guest-forms";
import { GroupsPanel } from "./groups-panel";
import { GuestRow } from "./guest-row";

export const dynamic = "force-dynamic";

export default async function GuestsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ group?: string; sent?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const event = await getEvent(id, user.id);
  if (!event) notFound();
  const { group, sent } = await searchParams;
  const allGuests = (await listGuests(id, user.id)) ?? [];
  const groups = (await listGroups(id, user.id)) ?? [];
  const guests = allGuests.filter(
    (gu) =>
      (group == null || (group === "" ? !gu.group : gu.group === group)) &&
      (sent !== "no" || (!gu.sentAt && !gu.revokedAt)),
  );
  const stats = await guestStats(id, user.id);
  const rsvps = event.rsvpEnabled ? ((await listRsvps(id, user.id)) ?? []) : [];
  const rsvpByGuest = new Map(rsvps.map((r) => [r.guest.id, r.rsvp]));
  const rsvpCounts = event.rsvpEnabled ? await rsvpStats(id, user.id) : null;
  const appUrl = await requestAppUrl();
  const emailStatus = await emailStatusByGuest(id, user.id);
  const { locale, t } = await getT();
  const g = t.app.guests;
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <p className="text-sm">
        <Link href={`/events/${event.id}`} className="text-stone-500 transition hover:text-brand-700">
          {locale === "ar" ? "→" : "←"} {g.back}
        </Link>
      </p>
      <div className="mt-2">
        <PageHeader title={fmt(g.title, { event: event.title })} />
      </div>
      <p className="mt-1 text-sm text-stone-500">
        {plural(g.activeGuests, stats?.total ?? 0, locale)}
        {stats && stats.total > 0 && (
          <span className="ms-2">
            - {fmt(g.openedOf, { opened: stats.opened, total: stats.total })}
          </span>
        )}
        {rsvpCounts && (
          <span className="ms-2">
            - {fmt(g.rsvpSummary, { yes: rsvpCounts.yes, no: rsvpCounts.no, seats: rsvpCounts.seats })}
          </span>
        )}
        {event.status !== "published" && (
          <span className={`ms-2 ${badgeWarning}`}>{g.publishFirst}</span>
        )}
      </p>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className={cardClass}>
          <h2 className="font-semibold">{g.addTitle}</h2>
          <AddGuestForm eventId={id} groups={groups.map((x) => x.name)} />
        </section>
        <section className={cardClass}>
          <h2 className="font-semibold">{g.importTitle}</h2>
          <ImportForm eventId={id} />
        </section>
      </div>
      <section className={`${cardClass} mt-6`}>
        <h2 className="font-semibold">{t.app.groups.title}</h2>
        <GroupsPanel eventId={id} groups={groups} active={group} />
      </section>
      <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-stone-500">{t.app.groups.filters}:</span>
        <Link className="hover:underline" href={`/events/${id}/guests`}>{t.app.groups.filterAll}</Link>
        <Link className="hover:underline" href={`/events/${id}/guests?group=`}>{t.app.groups.filterNone}</Link>
        <Link className="font-medium hover:underline" href={`/events/${id}/guests/queue`}>
          {t.app.queue.open}
        </Link>
        <Link className="hover:underline" href={`/events/${id}/guests?sent=no${group != null ? `&group=${encodeURIComponent(group)}` : ""}`}>
          {t.app.sent.filterNotSent}
        </Link>
      </div>
      <div className="mt-3">
        <BulkBar
          eventId={id}
          items={guests
            .filter((gu) => !gu.revokedAt)
            .map((gu) => ({
              id: gu.id,
              text: shareMessage(event.locale === "ar" ? "ar" : "en", {
                template: event.locale === "ar" ? event.messageAr : event.messageEn,
                guestName: gu.name,
                eventTitle: event.title,
                link: `${appUrl}/g/${gu.code}`,
              }),
            }))}
        />
      </div>
      <div className="mt-3">
        <EmailPanel
          eventId={id}
          enabled={emailEnabled()}
          guestIds={allGuests.filter((gu) => gu.email && !gu.sentAt && !gu.revokedAt).map((gu) => gu.id)}
        />
      </div>
      <section className={`${cardClass} mt-6`}>
        <h2 className="font-semibold">{t.app.doorAdmin.title}</h2>
        <div className="mt-2">
          <DoorPanel eventId={id} active={(await doorLinkStatus(id, user.id))?.active ?? false} />
        </div>
        <p className="mt-2 text-sm">
          <Link className="font-medium hover:underline" href={`/events/${id}/checkin`}>
            {t.app.doorAdmin.report}
          </Link>
        </p>
      </section>
      <div className="mt-6 flex items-center justify-between">
        <h2 className="font-semibold">{g.listTitle}</h2>
        <a
          href={`/events/${id}/guests/export`}
          className="text-sm font-medium text-stone-500 transition hover:text-brand-700"
        >
          {g.exportCsv}
        </a>
      </div>
      <ul className="mt-3 space-y-2">
        {guests.length === 0 && <li className="text-stone-500">{g.empty} {g.emptyHint}</li>}
        {guests.map((guest) => (
          <GuestRow
            key={guest.id}
            guest={guest}
            eventId={id}
            appUrl={appUrl}
            eventTitle={event.title}
            eventLocale={event.locale === "ar" ? "ar" : "en"}
            templates={{ en: event.messageEn, ar: event.messageAr }}
            emailStatus={emailStatus.get(guest.id) ?? null}
            groups={groups.map((x) => x.name)}
            rsvp={rsvpByGuest.get(guest.id) ?? null}
          />
        ))}
      </ul>
    </main>
  );
}
