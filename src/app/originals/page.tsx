import type { Metadata } from "next";
import { ArtworkPhotos } from "@/components/artwork/ArtworkPhotos";
import { getRoomPhoto } from "@/lib/room-photos";
import { getPublicArtworks } from "@/lib/blob-store";
import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { SoldLabel } from "@/components/cart/SoldLabel";
import { isSmallPainting } from "@/lib/shipping-eligibility";
import { FreeShippingTag } from "@/components/shipping/FreeShippingBadge";
import { SITE_URL, absoluteUrl } from "@/lib/site-url";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Original Paintings",
  description:
    "Browse original paintings by Deona Hawaii Art, inspired by the islands.",
  alternates: { canonical: "/originals" },
};

export default async function OriginalsPage() {
  const originals = await getPublicArtworks("original");

  // Lets Google show each painting with its price and whether it's still available.
  const productData = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Original Paintings by Deona Garcia",
    url: `${SITE_URL}/originals`,
    itemListElement: originals.map((art, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "Product",
        name: art.title.trim(),
        image: absoluteUrl(art.imageUrl),
        description: (art.description || art.medium || "Original painting").trim(),
        brand: { "@type": "Brand", name: "Deona Hawaii Art" },
        ...(art.price
          ? {
              offers: {
                "@type": "Offer",
                url: `${SITE_URL}/originals`,
                priceCurrency: "USD",
                price: (art.price / 100).toFixed(2),
                availability:
                  art.status === "available"
                    ? "https://schema.org/InStock"
                    : "https://schema.org/SoldOut",
              },
            }
          : {}),
      },
    })),
  };

  return (
    <section className="py-20 px-6 bg-sand-light">
      {originals.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(productData).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <p className="font-body text-xs font-semibold uppercase tracking-[0.3em] text-turquoise-deep mb-3">
            One of a Kind
          </p>
          <h1 className="font-heading text-5xl md:text-6xl font-light text-ocean-deep">
            Original Paintings
          </h1>
          <p className="font-body text-ocean mt-4 max-w-lg mx-auto">
            Each piece is an original work, painted by hand and inspired by the beauty of Hawaii.
          </p>
        </div>

        {originals.length > 0 ? (
          <div className="columns-1 md:columns-2 lg:columns-3 gap-8 space-y-8">
            {originals.map((art) => (
              <div key={art.id} className="break-inside-avoid group">
                <ArtworkPhotos
                  title={art.title}
                  imageUrl={art.imageUrl}
                  width={art.width}
                  height={art.height}
                  sold={art.status === "sold"}
                  roomPhoto={getRoomPhoto(art.imageUrl)}
                />
                <div className="mt-3 mb-2 flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-ocean-deep font-light text-lg">{art.title}</h3>
                    <div className="flex flex-wrap gap-2 text-sm text-ocean-deep/60 mt-1">
                      {art.medium && <span>{art.medium}</span>}
                      {art.medium && art.size && <span>&middot;</span>}
                      {art.size && <span>{art.size}</span>}
                    </div>
                    {art.price ? (
                      <p className="text-turquoise text-sm mt-1 flex items-center gap-2">
                        <span>{'$'}{(art.price / 100).toLocaleString()}</span>
                        {isSmallPainting(art) && <FreeShippingTag />}
                      </p>
                    ) : null}
                    {art.description && (
                      <p className="text-ocean-deep/50 text-sm mt-2 leading-relaxed">
                        {art.description}
                      </p>
                    )}
                  </div>
                  {art.status === "sold" ? (
                    <SoldLabel />
                  ) : (
                    <AddToCartButton productId={art.id} type="original" disabled={art.status !== "available"} details={{ title: art.title, imageUrl: art.imageUrl, price: art.price, type: "original" }} />
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-center text-ocean-deep/50 text-lg mt-12">
            New originals coming soon.
          </p>
        )}
      </div>
    </section>
  );
}
