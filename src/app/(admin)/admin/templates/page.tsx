import Link from "next/link";

import { requireAdmin } from "@/server/guards";
import { listTemplateSettings } from "@/server/services/admin";
import { listTemplates, templateName } from "@/templates";

import { TemplateToggle } from "./template-toggle";

export const dynamic = "force-dynamic";

export default async function TemplatesPage() {
  await requireAdmin();
  const templates = listTemplates();
  const settings = await listTemplateSettings();
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <p className="text-sm">
        <Link href="/admin" className="text-sm font-medium text-stone-500 transition hover:text-brand-700">
          Back to admin
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-bold">Templates</h1>
      <p className="mt-1 text-sm text-stone-600">
        Disabled templates cannot be used for new events. Existing events keep
        working.
      </p>
      <ul className="mt-6 space-y-2">
        {templates.map((t) => (
          <li
            key={t.manifest.key}
            className="flex items-center justify-between rounded-lg border border-stone-200 p-3"
          >
            <div>
              <span className="font-medium">{templateName(t, "en")}</span>
              <span className="ms-2 font-mono text-xs text-stone-400">
                {t.manifest.key}
              </span>
            </div>
            <TemplateToggle
              templateKey={t.manifest.key}
              enabled={settings[t.manifest.key] ?? true}
            />
          </li>
        ))}
      </ul>
    </main>
  );
}
