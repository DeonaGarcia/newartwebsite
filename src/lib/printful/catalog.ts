/**
 * Printful print-on-demand catalog.
 *
 * Products come from the Deona Hawaii Art store in Printful (Stores > Deona
 * Hawaii Art). Prices are the retail prices set in Printful. Nothing shows
 * on the site until PRINTS_LIVE is "true" in Vercel, so prices can be set
 * and checked first.
 *
 * Env vars (set in Vercel > Project > Settings > Environment Variables):
 *   PRINTFUL_API_KEY       Printful private token (Developers > Your tokens)
 *   PRINTFUL_STORE_ID      only needed for an account-level token
 *   PRINTS_LIVE            "true" to show prints and allow checkout
 *   PRINTFUL_AUTO_CONFIRM  "true" sends paid orders straight to production;
 *                          otherwise they wait in Printful as drafts
 */

import { PRINTFUL_PREFIX, isPrintfulProductId } from "./ids";

export { PRINTFUL_PREFIX, isPrintfulProductId, syncVariantIdFrom } from "./ids";

const API = "https://api.printful.com";

export interface PrintVariant {
  /** Printful sync variant ID */
  id: number;
  /** Cart product ID, e.g. "pf-123" */
  productId: string;
  name: string;
  /** Size/option label, e.g. "12″×12″" */
  label: string;
  /** Retail price in cents */
  price: number;
  imageUrl: string;
}

export interface PrintProduct {
  /** Printful sync product ID */
  id: number;
  name: string;
  thumbnailUrl: string;
  variants: PrintVariant[];
}

export function printsLive(): boolean {
  return process.env.PRINTS_LIVE === "true" && !!process.env.PRINTFUL_API_KEY;
}

function headers(): HeadersInit {
  const h: Record<string, string> = {
    Authorization: `Bearer ${process.env.PRINTFUL_API_KEY}`,
    "Content-Type": "application/json",
  };
  if (process.env.PRINTFUL_STORE_ID) h["X-PF-Store-Id"] = process.env.PRINTFUL_STORE_ID;
  return h;
}

async function pfGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: headers(),
    next: { revalidate: 600, tags: ["printful"] },
  });
  if (!res.ok) throw new Error(`Printful ${path} failed: ${res.status}`);
  const json = (await res.json()) as { result: T };
  return json.result;
}

interface SyncProductSummary {
  id: number;
  name: string;
  thumbnail_url: string | null;
  is_ignored?: boolean;
}

interface SyncVariant {
  id: number;
  name: string;
  synced: boolean;
  retail_price: string | null;
  currency: string;
  is_ignored?: boolean;
  product?: { image?: string; name?: string };
  files?: Array<{ type: string; preview_url: string | null }>;
}

/** "Winter in the Bay - Canvas Print / 12″×12″" -> "12″×12″" */
export function variantLabel(productName: string, variantName: string): string {
  const trimmed = variantName.startsWith(productName)
    ? variantName.slice(productName.length).replace(/^\s*[-/|]\s*/, "")
    : variantName;
  return trimmed || variantName;
}

/** "25.00" -> 2500; invalid or empty -> 0 */
export function toCents(price: string | null | undefined): number {
  if (!price) return 0;
  const n = Math.round(parseFloat(price) * 100);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Turns Printful's product + variants into what the site shows. */
export function mapProduct(
  summary: SyncProductSummary,
  variants: SyncVariant[]
): PrintProduct | null {
  const mapped: PrintVariant[] = variants
    .filter((v) => v.synced && !v.is_ignored && v.currency === "USD")
    .map((v) => {
      const preview = v.files?.find((f) => f.type === "preview")?.preview_url;
      return {
        id: v.id,
        productId: `${PRINTFUL_PREFIX}${v.id}`,
        name: v.name,
        label: variantLabel(summary.name, v.name),
        price: toCents(v.retail_price),
        imageUrl: preview || summary.thumbnail_url || v.product?.image || "",
      };
    })
    // Never offer anything without a retail price.
    .filter((v) => v.price > 0);

  if (mapped.length === 0) return null;
  return {
    id: summary.id,
    name: summary.name,
    thumbnailUrl: summary.thumbnail_url || mapped[0].imageUrl,
    variants: mapped,
  };
}

/** All products in the Printful store that are ready to sell. */
export async function getPrintProducts(): Promise<PrintProduct[]> {
  if (!printsLive()) return [];
  try {
    const summaries: SyncProductSummary[] = [];
    for (let offset = 0; offset < 1000; offset += 100) {
      const page = await pfGet<SyncProductSummary[]>(
        `/store/products?limit=100&offset=${offset}`
      );
      summaries.push(...page);
      if (page.length < 100) break;
    }

    const products = await Promise.all(
      summaries
        .filter((s) => !s.is_ignored)
        .map(async (s) => {
          const detail = await pfGet<{ sync_variants: SyncVariant[] }>(
            `/store/products/${s.id}`
          );
          return mapProduct(s, detail.sync_variants);
        })
    );
    return products.filter((p): p is PrintProduct => p !== null);
  } catch (err) {
    console.error("Could not load Printful products:", err);
    return [];
  }
}

export async function getPrintProduct(id: number): Promise<PrintProduct | null> {
  const all = await getPrintProducts();
  return all.find((p) => p.id === id) ?? null;
}

/** Finds a variant by cart product ID ("pf-123"). */
export async function findPrintVariant(
  productId: string
): Promise<{ product: PrintProduct; variant: PrintVariant } | null> {
  if (!isPrintfulProductId(productId)) return null;
  const all = await getPrintProducts();
  for (const product of all) {
    const variant = product.variants.find((v) => v.productId === productId);
    if (variant) return { product, variant };
  }
  return null;
}

export interface PrintfulRecipient {
  name: string;
  address1: string;
  address2?: string;
  city: string;
  state_code: string;
  country_code: string;
  zip: string;
  email?: string;
}

/**
 * Sends a paid order to Printful. Draft unless PRINTFUL_AUTO_CONFIRM is
 * "true", so orders can be checked in Printful before they're made.
 */
export async function createPrintfulOrder(params: {
  externalId: string;
  recipient: PrintfulRecipient;
  items: Array<{ syncVariantId: number; quantity: number }>;
}): Promise<{ id: number; status: string }> {
  const confirm = process.env.PRINTFUL_AUTO_CONFIRM === "true";
  const res = await fetch(`${API}/orders${confirm ? "?confirm=true" : ""}`, {
    method: "POST",
    headers: headers(),
    cache: "no-store",
    body: JSON.stringify({
      external_id: params.externalId.replace(/-/g, "").slice(0, 32),
      recipient: params.recipient,
      items: params.items.map((i) => ({
        sync_variant_id: i.syncVariantId,
        quantity: i.quantity,
      })),
    }),
  });
  if (!res.ok) {
    throw new Error(`Printful order failed: ${res.status} ${await res.text()}`);
  }
  const json = (await res.json()) as { result: { id: number; status: string } };
  return json.result;
}
