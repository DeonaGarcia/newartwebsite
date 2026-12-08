import type { MetadataRoute } from "next";
import { getPublicArtworks } from "@/lib/blob-store";
import { SITE_URL, absoluteUrl } from "@/lib/site-url";

// Built per request so new paintings show up in the sitemap right away.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let originals: Awaited<ReturnType<typeof getPublicArtworks>> = [];
  let prints: Awaited<ReturnType<typeof getPublicArtworks>> = [];
  try {
    [originals, prints] = await Promise.all([
      getPublicArtworks("original"),
      getPublicArtworks("print"),
    ]);
  } catch {
    // Fall back to pages only if the painting list can't be read.
  }

  const latest = (list: typeof originals) =>
    list.reduce<Date | undefined>((max, a) => {
      const d = a.updatedAt ? new Date(a.updatedAt) : undefined;
      return d && (!max || d > max) ? d : max;
    }, undefined);

  const all = [...originals, ...prints];

  return [
    {
      url: SITE_URL,
      lastModified: latest(all),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/originals`,
      lastModified: latest(originals),
      changeFrequency: "weekly",
      priority: 0.9,
      images: originals.map((a) => absoluteUrl(a.imageUrl)),
    },
    {
      url: `${SITE_URL}/prints`,
      lastModified: latest(prints),
      changeFrequency: "weekly",
      priority: 0.8,
      images: prints.map((a) => absoluteUrl(a.imageUrl)),
    },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/contact`, changeFrequency: "yearly", priority: 0.5 },
  ];
}
