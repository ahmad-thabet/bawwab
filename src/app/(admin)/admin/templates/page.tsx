import Link from "next/link";

import { buttonSecondary } from "@/components/ui";
import { getT } from "@/i18n/server";
import { requireAdmin } from "@/server/guards";
import { listTemplateSettings } from "@/server/services/admin";
import { listTemplates, templateName } from "@/templates";

import { TemplateToggle } from "./template-toggle";

export const dynamic = "force-dynamic";

export default async function TemplatesPage() {
  await requireAdmin();
  const { t, locale } = await getT();
  const a = t.app.admin;
  const templates = listTemplates();
  const settings = await listTemplateSettings();
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <p className="text-sm">
        <Link href="/admin" className="text-sm font-medium text-stone-500 transition hover:text-brand-700">
          {a.back}
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-bold">{a.templatesTitle}</h1>
      <p className="mt-1 text-sm text-stone-600">
        {a.templatesIntro}
      </p>
      <ul className="mt-6 space-y-2">
        {templates.map((tpl) => (
          <li
            key={tpl.manifest.key}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 p-3"
          >
            <div>
              <span className="font-medium">{templateName(tpl, locale)}</span>
              <span className="ms-2 font-mono text-xs text-stone-400">
                {tpl.manifest.key}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/admin/templates/preview/${encodeURIComponent(tpl.manifest.key)}?lang=${locale}`}
                className={`${buttonSecondary} min-h-11`}
                aria-label={`${t.app.dashboard.previewTemplate}: ${templateName(tpl, locale)}`}
              >
                {t.app.dashboard.previewTemplate}
              </Link>
              <TemplateToggle
                templateKey={tpl.manifest.key}
                enabled={settings[tpl.manifest.key] ?? true}
              />
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
