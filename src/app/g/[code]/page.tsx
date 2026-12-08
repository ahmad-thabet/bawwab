import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { isLocale } from "@/i18n";
import { recordGuestOpen } from "@/server/open-tracking";
import { resolveGuestCode } from "@/server/services/guests";
import { getTemplate } from "@/templates";
import { validateContent } from "@/templates/content-schema";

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
  if (!resolved) notFound();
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
  return (
    <template.Component
      content={content}
      guestName={resolved.guest.name}
      locale={locale}
    />
  );
}
