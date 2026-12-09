import { buildIcs } from "@/lib/ics";
import { eventWhen } from "@/lib/event-links";
import { getPublishedBySlug } from "@/server/services/publish";
import { getTemplate } from "@/templates";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const invitation = await getPublishedBySlug(slug);
  const template = invitation && getTemplate(invitation.templateKey);
  if (!invitation || !template) return new Response("Not found", { status: 404 });
  const when = eventWhen(template.manifest, invitation.content);
  if (!when.date) return new Response("Not found", { status: 404 });
  const body = buildIcs({
    uid: `${invitation.event.id}@bawwab`,
    title: invitation.event.title,
    date: when.date,
    time: when.time,
    venue: when.venue,
    timeZone: invitation.event.timeZone,
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="invitation.ics"',
      "Cache-Control": "no-store",
    },
  });
}
