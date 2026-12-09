import Link from "next/link";
import { notFound } from "next/navigation";
import { createElement } from "react";

import type { Locale } from "@/i18n";
import { requireAdmin } from "@/server/guards";
import { getTemplate } from "@/templates";

export const dynamic = "force-dynamic";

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
  const locale: Locale = lang === "ar" ? "ar" : "en";
  return (
    <>
      <nav className="flex gap-4 bg-stone-100 px-4 py-2 text-sm">
        <Link href="/admin/templates" className="font-medium text-brand-700 hover:underline">
          Templates
        </Link>
        <Link href={`/admin/templates/preview/${key}?lang=en`} className="hover:underline">
          EN
        </Link>
        <Link href={`/admin/templates/preview/${key}?lang=ar`} className="hover:underline">
          AR
        </Link>
      </nav>
      {createElement(template.Component, {
        content: template.manifest.sample[locale],
        guestName: undefined,
        locale,
      })}
    </>
  );
}
