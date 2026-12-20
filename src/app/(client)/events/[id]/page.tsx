import { notFound } from "next/navigation";

import { OpensChart } from "@/components/opens-chart";
import { requestAppUrl } from "@/server/app-url";
import { requireUser } from "@/server/guards";
import { getDailyOpens } from "@/server/open-tracking";
import { getEvent } from "@/server/services/events";
import { getTemplate } from "@/templates";

import { DeleteEvent } from "./delete-event";
import { Editor } from "./editor";

export const dynamic = "force-dynamic";

export default async function EventEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const event = await getEvent(id, user.id);
  if (!event) notFound();
  const template = getTemplate(event.templateKey);
  if (!template) notFound();
  const dailyOpens = await getDailyOpens(event.id);
  return (
    <>
      <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6">
        <OpensChart rows={dailyOpens} />
      </div>
      <Editor
      eventId={event.id}
      initialTitle={event.title}
      initialLocale={event.locale}
      initialContent={JSON.parse(event.content)}
      initialRsvpEnabled={event.rsvpEnabled}
      initialRsvpDeadline={
        event.rsvpDeadline ? event.rsvpDeadline.toISOString().slice(0, 10) : null
      }
      initialMaxPartySize={event.maxPartySize}
      initialTimeZone={event.timeZone}
      initialMessageEn={event.messageEn}
      initialMessageAr={event.messageAr}
      manifest={template.manifest}
      status={event.status}
      slug={event.slug}
      appUrl={await requestAppUrl()}
    />
      <DeleteEvent eventId={event.id} admin={user.role === "admin"} allowTwoFactor={user.twoFactorEnabled} />
    </>
  );
}
