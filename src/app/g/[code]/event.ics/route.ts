import { buildIcs } from "@/lib/ics";
import { eventWhen } from "@/lib/event-links";
import { resolveGuestCode } from "@/server/services/guests";
import { getTemplate } from "@/templates";
import { validateContent } from "@/templates/content-schema";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const resolved = await resolveGuestCode(code);
  const template = resolved && getTemplate(resolved.event.templateKey);
  if (!resolved || !template) return new Response("Not found", { status: 404 });
  const content = validateContent(template.manifest, JSON.parse(resolved.event.content));
  const when = eventWhen(template.manifest, content);
  if (!when.date) return new Response("Not found", { status: 404 });
  const body = buildIcs({
    uid: `${resolved.event.id}@bawwab`,
    title: resolved.event.title,
    date: when.date,
    time: when.time,
    venue: when.venue,
    timeZone: resolved.event.timeZone,
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="invitation.ics"',
      "Cache-Control": "no-store",
    },
  });
}
