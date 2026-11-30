import { getPrintProducts } from "@/lib/printful/catalog";

/**
 * GET /feeds/meta-catalog
 * Product feed (CSV) for a Facebook/Instagram catalog. Add this URL as a
 * scheduled data feed in Meta Commerce Manager > Catalog > Data sources.
 * Empty until PRINTS_LIVE is "true" and prints have retail prices.
 */
export const revalidate = 3600;

const COLUMNS = [
  "id",
  "item_group_id",
  "title",
  "description",
  "availability",
  "condition",
  "price",
  "link",
  "image_link",
  "brand",
] as const;

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export async function GET() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://deonahawaiiart.com";
  const products = await getPrintProducts();

  const rows = products.flatMap((product) =>
    product.variants.map((v) => ({
      id: v.productId,
      item_group_id: `pf-product-${product.id}`,
      title: `${product.name} (${v.label})`.slice(0, 150),
      description: `${product.name}, printed to order from an original painting by Deona Hawaii Art.`,
      availability: "in stock",
      condition: "new",
      price: `${(v.price / 100).toFixed(2)} USD`,
      link: `${base}/prints/${product.id}?variant=${v.id}`,
      image_link: v.imageUrl,
      brand: "Deona Hawaii Art",
    }))
  );

  const csv = [
    COLUMNS.join(","),
    ...rows.map((r) => COLUMNS.map((c) => csvCell(r[c])).join(",")),
  ].join("\n");

  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8" },
  });
}
