/** Cart product IDs for Printful items look like "pf-<syncVariantId>". */
export const PRINTFUL_PREFIX = "pf-";

export function isPrintfulProductId(productId: string): boolean {
  return productId.startsWith(PRINTFUL_PREFIX);
}

export function syncVariantIdFrom(productId: string): number | null {
  if (!isPrintfulProductId(productId)) return null;
  const n = Number(productId.slice(PRINTFUL_PREFIX.length));
  return Number.isInteger(n) && n > 0 ? n : null;
}
