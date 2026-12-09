import type { Metadata } from "next";

import type { Locale } from "@/i18n";

type Seo = { title: string; description: string; alt: string };

/** Landing metadata for one language: title, description, canonical, hreflang and Open Graph. */
export function landingMetadata(base: string, locale: Locale, seo: Seo): Metadata {
  const url = (l: Locale) => `/?lang=${l}`;
  return {
    metadataBase: base ? new URL(base) : undefined,
    title: seo.title,
    description: seo.description,
    alternates: {
      canonical: url(locale),
      languages: { en: url("en"), ar: url("ar"), "x-default": url("en") },
    },
    openGraph: {
      type: "website",
      title: seo.title,
      description: seo.description,
      url: url(locale),
      siteName: "Bawwab",
      locale: locale === "ar" ? "ar" : "en",
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: seo.alt }],
    },
    twitter: { card: "summary_large_image", title: seo.title, description: seo.description },
  };
}

/** schema.org description of the product. Contains no personal data. */
export function landingJsonLd(seo: Seo, locale: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Bawwab",
    description: seo.description,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    inLanguage: locale,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
}

/** Paths that must never be crawled: invitations, personal links, door mode and signed-in areas. */
export const DISALLOWED_PATHS = ["/i/", "/g/", "/door/", "/admin", "/dashboard", "/billing", "/events", "/preview", "/api/"];
