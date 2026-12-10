import Link from "next/link";

import { isRtl, type Locale } from "@/i18n";
import { getT } from "@/i18n/server";
import { templateName, type RegisteredTemplate } from "@/templates";

export async function TemplateSample({ template, locale, home }: {
  template: RegisteredTemplate;
  locale: Locale;
  home: "/admin/templates" | "/dashboard";
}) {
  const { t, locale: appLocale } = await getT();
  const base = home === "/dashboard" ? `${home}/templates` : `${home}/preview`;
  const Template = template.Component;
  return (
    <main>
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-3 sm:px-6">
        <div>
          <Link href={home} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 hover:underline">
            {home === "/dashboard" ? t.app.nav.myEvents : t.app.nav.templates}
          </Link>
          <p className="font-semibold">{templateName(template, appLocale)}</p>
          <p className="text-sm text-stone-600">{t.app.dashboard.templateSample}</p>
        </div>
        <nav aria-label={t.app.dashboard.fieldLanguage} className="flex flex-wrap gap-2">
          {(["en", "ar"] as const).map((lang) => (
            <Link
              key={lang}
              href={`${base}/${encodeURIComponent(template.manifest.key)}?lang=${lang}`}
              lang={lang}
              aria-current={locale === lang ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium ${locale === lang ? "bg-brand-50 text-brand-800" : "text-stone-700 hover:bg-stone-100"}`}
            >
              {lang === "ar" ? "العربية" : "English"}
            </Link>
          ))}
        </nav>
      </header>
      <section lang={locale} dir={isRtl(locale) ? "rtl" : "ltr"} aria-label={templateName(template, locale)}>
        <Template content={template.manifest.sample[locale]} locale={locale} />
      </section>
    </main>
  );
}
