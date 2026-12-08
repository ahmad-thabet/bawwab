import { notFound } from "next/navigation";

import { requireUser } from "@/server/guards";
import { getEvent } from "@/server/services/events";
import { getTemplate } from "@/templates";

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
  return (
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
      manifest={template.manifest}
      status={event.status}
      slug={event.slug}
      appUrl={process.env.APP_URL ?? ""}
    />
  );
}
