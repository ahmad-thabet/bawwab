import { notFound } from "next/navigation";

import { isLocale } from "@/i18n";
import { requireUser } from "@/server/guards";
import { getEvent } from "@/server/services/events";
import { getTemplate } from "@/templates";
import { validateContent } from "@/templates/content-schema";

export const dynamic = "force-dynamic";

/** Owner-only live preview: renders the exact public template output. */
export default async function PreviewPage({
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
  const locale = isLocale(event.locale) ? event.locale : "en";
  let content: ReturnType<typeof validateContent> | null = null;
  try {
    content = validateContent(template.manifest, JSON.parse(event.content));
  } catch {
    // Required content is normally missing while a new draft is being filled in.
  }
  return (
    <main lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      {content ? <article><template.Component content={content} locale={locale} /></article> : (
        <p className="p-6 text-center text-sm text-stone-600">
          {locale === "ar" ? "أكمل الحقول المطلوبة لعرض معاينة الدعوة." : "Complete the required fields to preview your invitation."}
        </p>
      )}
    </main>
  );
}
