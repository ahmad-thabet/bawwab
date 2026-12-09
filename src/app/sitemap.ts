import type { MetadataRoute } from "next";

import { requestAppUrl } from "@/server/app-url";

export const dynamic = "force-dynamic";

/** The landing page only, in both languages. Invitations are never listed. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = await requestAppUrl();
  if (!base) return [];
  return [
    {
      url: `${base}/?lang=en`,
      alternates: { languages: { en: `${base}/?lang=en`, ar: `${base}/?lang=ar` } },
    },
  ];
}
