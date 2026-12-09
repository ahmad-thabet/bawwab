import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isLocale } from "@/i18n";
import { EventLinks } from "@/components/event-links";
import { eventLinks } from "@/lib/event-links";
import { getPublishedBySlug } from "@/server/services/publish";
import { getTemplate } from "@/templates";

export const dynamic = "force-dynamic";

/** OG tags expose the event title only, never guest data (plan section 6). */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const invitation = await getPublishedBySlug(slug);
  return {
    title: invitation?.event.title ?? "Invitation",
    robots: { index: false, follow: false },
  };
}

export default async function InvitationPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const invitation = await getPublishedBySlug(slug);
  if (!invitation) notFound();
  const template = getTemplate(invitation.templateKey);
  if (!template) notFound();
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
