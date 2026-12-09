import type { MetadataRoute } from "next";

import { requestAppUrl } from "@/server/app-url";
import { DISALLOWED_PATHS } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = await requestAppUrl();
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: DISALLOWED_PATHS }],
    ...(base ? { sitemap: `${base}/sitemap.xml` } : {}),
  };
}
