// Hawai'i County (Big Island) ZIP codes — the only addresses eligible for
// free "island-wide" delivery on paintings larger than 24" x 28".
// Source: zip-codes.com/county/hi-hawaii.asp (32 ZIPs: 14 standard + 18 PO box)
export const BIG_ISLAND_ZIPS = new Set([
  "96704", "96710", "96718", "96719", "96720", "96721", "96725", "96726",
  "96727", "96728", "96737", "96738", "96739", "96740", "96743", "96745",
  "96749", "96750", "96755", "96760", "96764", "96771", "96772", "96773",
  "96774", "96776", "96777", "96778", "96780", "96781", "96783", "96785",
]);

export function isBigIslandZip(zip: string | undefined | null): boolean {
  if (!zip) return false;
  const digits = zip.trim().slice(0, 5);
  return BIG_ISLAND_ZIPS.has(digits);
}

export function isUSCountry(country: string | undefined | null): boolean {
  if (!country) return false;
  const c = country.trim().toUpperCase();
  return (
    c === "US" ||
    c === "USA" ||
    c === "UNITED STATES" ||
    c === "UNITED STATES OF AMERICA"
  );
}

export interface ShippingEligibilityResult {
  blocked: boolean;
  reason?: string;
  shippingCost: number; // cents — only meaningful when !blocked
  shippingLabel: string;
}

// Flat rate for paintings larger than 24"x28" shipped off the Big Island.
const LARGE_ITEM_SURCHARGE_CENTS = 25000;

/**
 * Shipping rules (confirmed with Deona 2026-07-08):
 * - International (non-US) orders: blocked at checkout, customer must
 *   contact Deona directly to arrange shipping.
 * - Paintings <=24"x28" ("freeShipping" flag): free shipping anywhere in the US.
 * - Paintings >24"x28": free "island-wide" delivery within the Big Island
 *   (Hawai'i County ZIPs); a flat $250 surcharge applies for the rest of
 *   the US (mainland or other Hawaiian islands).
 */
export function evaluateShippingEligibility(opts: {
  hasLargeItem: boolean;
  country: string | undefined | null;
  zip: string | undefined | null;
}): ShippingEligibilityResult {
  const { hasLargeItem, country, zip } = opts;

  if (!isUSCountry(country)) {
    return {
      blocked: true,
      reason:
        "International shipping isn't available through checkout yet. Please contact Deona directly so she can arrange shipping for your order.",
      shippingCost: 0,
      shippingLabel: "Contact for international shipping",
    };
  }

  if (hasLargeItem && !isBigIslandZip(zip)) {
    return {
      blocked: false,
      shippingCost: LARGE_ITEM_SURCHARGE_CENTS,
      shippingLabel: "Flat-rate shipping (large painting)",
    };
  }

  return {
    blocked: false,
    shippingCost: 0,
    shippingLabel: hasLargeItem ? "Free island-wide delivery" : "Free shipping",
  };
}


// ─── Size class ──────────────────────────────────────────────────
// Rule (Jul 8): paintings up to 24" x 28" ship free in the US. The size
// string is the source of truth; the admin "Free Shipping" box is only
// used when the size can't be read.
const SMALL_MAX_SHORT_IN = 24;
const SMALL_MAX_LONG_IN = 28;

export function parseSizeInches(size: string | undefined | null): [number, number, number | null] | null {
  if (!size) return null;
  const nums = (size.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => n > 0);
  if (nums.length < 2) return null;
  return [nums[0], nums[1], nums.length > 2 ? nums[2] : null];
}

export function isSmallPainting(art: {
  size?: string;
  freeShipping?: boolean;
  canvas_width_in?: number;
  canvas_height_in?: number;
}): boolean {
  let w = art.canvas_width_in;
  let h = art.canvas_height_in;
  if (!w || !h) {
    const parsed = parseSizeInches(art.size);
    if (parsed) [w, h] = parsed;
  }
  if (w && h) {
    const short = Math.min(w, h);
    const long = Math.max(w, h);
    return short <= SMALL_MAX_SHORT_IN && long <= SMALL_MAX_LONG_IN;
  }
  return art.freeShipping === true;
}
