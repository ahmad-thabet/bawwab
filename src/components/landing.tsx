import Link from "next/link";

import type { Locale, Messages } from "@/i18n";
import { isRtl } from "@/i18n";
import { listTemplates, templateName } from "@/templates";

import { BrandLockup, BrandMark, buttonPrimary, buttonSecondary } from "./ui";

type LandingMessages = Messages["landing"];

/** Showcase art per template key; falls back to the brand gradient. */
const templateArt: Record<string, string> = {
  "wedding-classic": "from-sand-400 to-sand-600",
  "birthday-fun": "from-rose-400 to-fuchsia-600",
  "graduation-party": "from-sky-500 to-indigo-700",
  "engagement-elegance": "from-amber-300 to-rose-500",
  "corporate-event": "from-slate-500 to-slate-800",
};

function FeatureIcon({ index }: { index: number }) {
  const paths = [
    // template / sparkles
    "M5 4h14v16H5z M9 8h6 M9 12h6 M9 16h4",
    // personal link
    "M10 14a4 4 0 0 0 6 0l2-2a4 4 0 1 0-6-6l-1 1 M14 10a4 4 0 0 0-6 0l-2 2a4 4 0 1 0 6 6l1-1",
    // rsvp check
    "M20 6 9 17l-5-5",
    // chart
    "M4 20V10 M10 20V4 M16 20v-8 M22 20H2",
    // globe / languages
    "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3c3 3 3 15 0 18 M12 3c-3 3-3 15 0 18",
    // code / self-host
    "m8 7-5 5 5 5 M16 7l5 5-5 5",
  ];
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d={paths[index % paths.length]} />
    </svg>
  );
}

/** Decorative invitation-card mock for the hero. */
function HeroMock({ t }: { t: LandingMessages["hero"]["mock"] }) {
  return (
    <div className="relative">
      <div className="absolute -inset-4 -z-10 rotate-2 rounded-[2rem] bg-brand-100" />
      <div className="rounded-[2rem] border border-stone-200 bg-white p-8 text-center shadow-card">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold-500">
          {t.eyebrow}
        </p>
        <p className="mt-6 font-display text-4xl font-bold tracking-tight text-stone-900">
          {t.names}
        </p>
        <div className="mx-auto mt-4 h-px w-16 bg-sand-300" />
        <p className="mt-4 text-sm text-stone-600">
          {t.date} · {t.venue}
        </p>
        <p className="mt-6 text-sm text-stone-500">{t.invited}</p>
        <span className="mt-3 inline-flex items-center rounded-full bg-brand-700 px-5 py-1.5 text-xs font-semibold text-white">
          {t.rsvp}
        </span>
      </div>
      <div className="absolute -bottom-5 -end-3 rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-medium text-brand-700 shadow-card">
        {t.opened}
      </div>
    </div>
  );
}

export function Landing({
  locale,
  messages,
  signupOpen,
}: {
  locale: Locale;
  messages: Messages;
  signupOpen: boolean;
}) {
  const t = messages.landing;
  const rtl = isRtl(locale);
  const templates = listTemplates();
  const otherLocale: Locale = locale === "ar" ? "en" : "ar";
  const ctaHref = signupOpen ? "/signup" : "/login";
  return (
    <div dir={rtl ? "rtl" : "ltr"} lang={locale} className="bg-sand-50">
      <header className="sticky top-0 z-20 border-b border-stone-200/70 bg-sand-50/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <BrandLockup name={messages.appName} />
          <nav className="hidden items-center gap-1 md:flex">
            <a href="#features" className="rounded-full px-3 py-1.5 text-sm font-medium text-stone-600 transition hover:bg-stone-100 hover:text-stone-900">
              {t.nav.features}
            </a>
            <a href="#how" className="rounded-full px-3 py-1.5 text-sm font-medium text-stone-600 transition hover:bg-stone-100 hover:text-stone-900">
              {t.nav.how}
            </a>
            <a href="#templates" className="rounded-full px-3 py-1.5 text-sm font-medium text-stone-600 transition hover:bg-stone-100 hover:text-stone-900">
              {t.nav.templates}
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href={`/?lang=${otherLocale}`}
              className="rounded-full px-3 py-1.5 text-sm font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-900"
            >
              {otherLocale === "ar" ? "العربية" : "English"}
            </Link>
            <Link href="/login" className={buttonSecondary}>
              {t.nav.signIn}
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800">
              <BrandMark className="h-4 w-4" />
              {t.hero.eyebrow}
            </p>
            <h1 className="mt-5 font-display text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
              {t.hero.title}
            </h1>
            <p className="mt-5 max-w-xl text-lg text-stone-600">
              {t.hero.subtitle}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href={ctaHref} className={`${buttonPrimary} px-6 py-3 text-base`}>
                {t.hero.primary}
              </Link>
              <Link href="/login" className={`${buttonSecondary} px-6 py-3 text-base`}>
                {t.hero.secondary}
              </Link>
            </div>
          </div>
          <div className="mx-auto w-full max-w-sm">
            <HeroMock t={t.hero.mock} />
          </div>
        </section>

        <section id="features" className="border-y border-stone-200/70 bg-white">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight">
                {t.features.title}
              </h2>
              <p className="mt-3 text-lg text-stone-600">{t.features.subtitle}</p>
            </div>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {t.features.items.map((item, index) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-stone-200 bg-sand-50 p-5 transition hover:border-brand-300 hover:shadow-card"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-700 text-white">
                    <FeatureIcon index={index} />
                  </span>
                  <h3 className="mt-4 font-semibold">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="how" className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <h2 className="text-center font-display text-3xl font-bold tracking-tight">
            {t.how.title}
          </h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-3">
            {t.how.steps.map((step, index) => (
              <div key={step.title} className="text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border-2 border-brand-600 font-display text-lg font-bold text-brand-700">
                  {index + 1}
                </span>
                <h3 className="mt-4 font-semibold">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section id="templates" className="border-y border-stone-200/70 bg-white">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight">
                {t.templates.title}
              </h2>
              <p className="mt-3 text-lg text-stone-600">{t.templates.subtitle}</p>
            </div>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {templates.map((template) => (
                <div
                  key={template.manifest.key}
                  className="overflow-hidden rounded-2xl border border-stone-200 bg-sand-50"
                >
                  <div
                    className={`flex h-24 items-center justify-center bg-gradient-to-br ${templateArt[template.manifest.key] ?? "from-brand-700 to-brand-900"}`}
                  >
                    <span className="text-white/90">
                      <BrandMark className="h-10 w-10" />
                    </span>
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-semibold uppercase tracking-widest text-gold-500">
                      {t.categories[template.manifest.category as keyof LandingMessages["categories"]] ?? template.manifest.category}
                    </p>
                    <h3 className="mt-1 font-semibold">
                      {templateName(template, locale)}
                    </h3>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="rounded-3xl bg-brand-800 px-6 py-14 text-center text-white sm:px-12">
            <h2 className="font-display text-3xl font-bold tracking-tight">
              {t.cta.title}
            </h2>
            <p className="mt-3 text-brand-100">{t.cta.subtitle}</p>
            <Link
              href={ctaHref}
              className="mt-8 inline-flex items-center justify-center rounded-full bg-white px-6 py-3 text-base font-semibold text-brand-800 transition hover:bg-brand-50"
            >
              {t.cta.button}
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200/70">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 sm:px-6">
          <BrandLockup name={messages.appName} />
          <p className="text-sm text-stone-500">{t.footer.openSource}</p>
          <a
            href="https://github.com/ahmad-thabet/bawwab"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 transition hover:text-brand-700"
          >
            <svg viewBox="0 0 16 16" fill="currentColor" className="h-4 w-4" aria-hidden="true">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
            </svg>
            {t.footer.github}
          </a>
        </div>
      </footer>
    </div>
  );
}
