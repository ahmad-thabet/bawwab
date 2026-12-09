import { headers } from "next/headers";

import { EventLinks } from "@/components/event-links";
import { Landing } from "@/components/landing";
import { defaultLocale, getMessages, isLocale, type Locale } from "@/i18n";
import { eventLinks } from "@/lib/event-links";
import { resolveHost } from "@/server/services/domains";
import {
  getLatestPublishedForClient,
  getPublishedById,
} from "@/server/services/publish";
import { isSignupEnabled, trialPackageId } from "@/server/services/signup";
import { getTemplate } from "@/templates";

export const dynamic = "force-dynamic";

/** Arabic wins when the visitor's browser asks for it. */
function detectLocale(acceptLanguage: string | null, lang?: string): Locale {
  if (lang && isLocale(lang)) return lang;
  const accept = acceptLanguage?.toLowerCase() ?? "";
  if (/(^|[,;\s])ar([-,;]|$)/.test(accept)) return "ar";
  return defaultLocale;
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  // Custom domains (plan v0.3.0): a verified custom host renders its event
  // in place. Unmapped hosts (including the app's own domain) get the
  // normal landing page.
  const headerList = await headers();
  const host = headerList.get("host");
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

  const { lang } = await searchParams;
  const locale = detectLocale(headerList.get("accept-language"), lang);
  const signupOpen =
    (await isSignupEnabled().catch(() => false)) &&
    (await trialPackageId().catch(() => null)) != null;
  return (
    <Landing locale={locale} messages={getMessages(locale)} signupOpen={signupOpen} />
  );
}
