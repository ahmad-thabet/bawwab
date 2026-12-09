import { headers } from "next/headers";

import { EventLinks } from "@/components/event-links";
import { defaultLocale, getMessages, isLocale } from "@/i18n";
import { eventLinks } from "@/lib/event-links";
import { resolveHost } from "@/server/services/domains";
import {
  getLatestPublishedForClient,
  getPublishedById,
} from "@/server/services/publish";
import { getTemplate } from "@/templates";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  // Custom domains (plan v0.3.0): a verified custom host renders its event
  // in place. Unmapped hosts (including the app's own domain) get the
  // normal landing page.
  const host = (await headers()).get("host");
  if (host) {
    const target = await resolveHost(host).catch(() => null);
    if (target) {
      const invitation =
        target.kind === "event"
          ? await getPublishedById(target.eventId)
          : await getLatestPublishedForClient(target.clientId);
      if (invitation) {
        const template = getTemplate(invitation.templateKey);
        if (template) {
          const locale = isLocale(invitation.event.locale)
            ? invitation.event.locale
            : "en";
          const links = eventLinks(
            template.manifest,
            invitation.content,
            invitation.event.title,
          );
          return (
            <>
              <template.Component content={invitation.content} locale={locale} />
              <EventLinks
                calendarUrl={links.calendarUrl}
                mapsUrl={links.mapsUrl}
                locale={locale}
              />
            </>
          );
        }
      }
    }
  }

  const messages = getMessages(defaultLocale);
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 text-center">
      <h1 className="text-4xl font-bold tracking-tight">{messages.appName}</h1>
      <p className="mt-4 max-w-md text-lg text-neutral-600">{messages.tagline}</p>
    </main>
  );
}
