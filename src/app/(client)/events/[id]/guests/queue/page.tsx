import Link from "next/link";
import { notFound } from "next/navigation";

import { requestAppUrl } from "@/server/app-url";
import { requireUser } from "@/server/guards";
import { getT } from "@/i18n/server";
import { shareMessage } from "@/lib/share";
import { getEvent } from "@/server/services/events";
import { listGuests } from "@/server/services/guests";

import { QueueClient } from "./queue-client";

export const dynamic = "force-dynamic";

/** Steps through guests who have not been sent an invitation yet. */
export default async function QueuePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const event = await getEvent(id, user.id);
  if (!event) notFound();
  const { t } = await getT();
  const appUrl = await requestAppUrl();
  const locale = event.locale === "ar" ? "ar" : "en";
  const unsent = ((await listGuests(id, user.id)) ?? []).filter((g) => !g.revokedAt && !g.sentAt);
  const items = unsent
    .filter((g) => g.phone)
    .map((g) => ({
      id: g.id,
      name: g.name,
      phone: g.phone as string,
      text: shareMessage(locale, {
        template: locale === "ar" ? event.messageAr : event.messageEn,
        guestName: g.name,
        eventTitle: event.title,
        link: `${appUrl}/g/${g.code}`,
      }),
    }));
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-8 sm:px-6">
      <Link href={`/events/${id}/guests`} className="text-sm text-stone-500 hover:underline">
        {t.app.queue.back}
      </Link>
      <h1 className="mt-2 font-display text-2xl font-bold">{t.app.queue.title}</h1>
      <QueueClient eventId={id} items={items} skipped={unsent.length - items.length} />
    </main>
  );
}
