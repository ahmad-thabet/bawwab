import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { isLocale } from "@/i18n";
import { GuestQr } from "@/components/guest-qr";
import { EventLinks } from "@/components/event-links";
import { eventLinks, eventWhen } from "@/lib/event-links";
import { zoneLabel } from "@/lib/ics";
import { recordCodeMiss } from "@/server/code-lookup";
import { clientIpFromHeaders } from "@/server/rate-limit";
import { recordGuestOpen } from "@/server/open-tracking";
import { resolveGuestCode } from "@/server/services/guests";
import { hasFeature } from "@/server/services/packages";
import { getRsvpForGuest } from "@/server/services/rsvp";
import { getTemplate } from "@/templates";
import { validateContent } from "@/templates/content-schema";

import { RsvpForm } from "./rsvp-form";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  // Never reveal the guest name in metadata (plan section 6).
  return {
    title: "Invitation",
    robots: { index: false, follow: false },
  };
}

export default async function GuestInvitationPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const resolved = await resolveGuestCode(code);
  if (!resolved) {
    // Unknown, revoked and unpublished all look the same: one 404.
    const headerList = await headers();
    await recordCodeMiss(clientIpFromHeaders((name) => headerList.get(name)));
    notFound();
  }
  // Open tracking: bots are filtered inside recordGuestOpen; nothing
  // about the visitor is stored beyond the three counters (plan section 6).
  const userAgent = (await headers()).get("user-agent");
  await recordGuestOpen(resolved.guest.id, userAgent);
  const template = getTemplate(resolved.event.templateKey);
  if (!template) notFound();
  const content = validateContent(
    template.manifest,
    JSON.parse(resolved.event.content),
  );
  const locale = isLocale(resolved.event.locale) ? resolved.event.locale : "en";
  const links = eventLinks(
    template.manifest,
    content,
    resolved.event.title,
    resolved.event.timeZone,
  );
  const when = eventWhen(template.manifest, content);
  const tz = resolved.event.timeZone;
  const rsvpAvailable =
    resolved.event.rsvpEnabled &&
    (await hasFeature(resolved.event.ownerId, "rsvp"));
  const existingRsvp = rsvpAvailable
    ? await getRsvpForGuest(resolved.guest.id)
    : null;
  return (
    <main lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <article>
        <template.Component
          content={content}
          guestName={resolved.guest.name}
          locale={locale}
        />
      </article>
      <EventLinks
        calendarUrl={links.calendarUrl}
        mapsUrl={links.mapsUrl}
        locale={locale}
        icsUrl={when.date ? `/g/${code}/event.ics` : null}
        whenLabel={tz && when.date ? zoneLabel(when.date, when.time, tz, locale) : null}
      />
      <GuestQr
        code={resolved.guest.code}
        caption={locale === "ar" ? "أظهر هذا الرمز عند الباب" : "Show this code at the door"}
      />
      {rsvpAvailable && (
        <RsvpForm
          code={code}
          locale={locale}
          existing={existingRsvp}
          icsUrl={when.date ? `/g/${code}/event.ics` : null}
          maxPartySize={
            [resolved.event.maxPartySize, resolved.guest.maxParty]
              .filter((n): n is number => n != null)
              .reduce<number | null>((min, n) => (min == null || n < min ? n : min), null)
          }
          deadline={resolved.event.rsvpDeadline}
        />
      )}
    </main>
  );
}
