import { notFound } from "next/navigation";

import { TemplateSample } from "@/components/template-sample";
import { isLocale } from "@/i18n";
import { getT } from "@/i18n/server";
import { requireAdmin } from "@/server/guards";
import { getTemplate } from "@/templates";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

/** Shows a template with its dummy sample data, in either language. */
export default async function TemplatePreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ key: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  await requireAdmin();
  const { key } = await params;
  const { lang } = await searchParams;
  const template = getTemplate(key);
  if (!template) notFound();
  const { locale } = await getT();
  return <TemplateSample template={template} locale={lang && isLocale(lang) ? lang : locale} home="/admin/templates" />;
}
