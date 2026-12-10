import { notFound } from "next/navigation";

import { TemplateSample } from "@/components/template-sample";
import { isLocale } from "@/i18n";
import { getT } from "@/i18n/server";
import { requireUser } from "@/server/guards";
import { isTemplateEnabled } from "@/server/services/admin";
import { getTemplate } from "@/templates";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function DashboardTemplatePage({ params, searchParams }: {
  params: Promise<{ key: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  await requireUser();
  const { key } = await params;
  const { lang } = await searchParams;
  const { locale } = await getT();
  const template = getTemplate(key);
  if (!template || !(await isTemplateEnabled(key))) notFound();
  return <TemplateSample template={template} locale={lang && isLocale(lang) ? lang : locale} home="/dashboard" />;
}
