import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { SITE_URL, isPublicHost } from "@/lib/site-url";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = (await headers()).get("host");

  // Test and preview addresses (workers.dev, vercel.app) stay out of Google,
  // so only deonahawaiiart.com is indexed and there is no duplicate content.
  if (!isPublicHost(host)) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api", "/checkout"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
