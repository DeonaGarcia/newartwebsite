import { getPublicArtworks } from "@/lib/blob-store";
import type { Artwork } from "@/lib/types";
import {
  isBigIslandZip,
  isSmallPainting,
  isUSCountry,
  parseSizeInches,
} from "@/lib/shipping-eligibility";
import { ORIGIN_ADDRESS } from "./types";

/**
 * Checkout shipping quote.
 *
 * - US, small paintings (<= 24" x 28"): free.
 * - Big Island addresses: free for every painting.
 * - Big paintings elsewhere in the US, and every international order:
 *   live EasyPost rates, cheapest of UPS and FedEx (any carrier if neither
 *   returns a rate).
 * - If EasyPost can't quote: US falls back to the old flat $250; international
 *   is blocked with a "contact Deona" message.
 */

export interface QuoteAddress {
  name?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface ShippingQuoteResult {
  blocked: boolean;
  reason?: string;
  shippingCost: number; // cents
  shippingLabel: string;
  deliveryDays?: number | null;
}

const FLAT_LARGE_US_CENTS = 25000;
const PREFERRED_CARRIERS = /ups|fedex/i;

function normCountry(country?: string): string {
  const c = (country || "US").trim().toUpperCase();
  return isUSCountry(c) ? "US" : c;
}

function parcelFor(art: Artwork) {
  let w = art.canvas_width_in;
  let h = art.canvas_height_in;
  let d = art.canvas_depth_in;
  if (!w || !h) {
    const parsed = parseSizeInches(art.size);
    if (parsed) {
      [w, h] = parsed;
      if (!d && parsed[2]) d = parsed[2];
    }
  }
  w = w || 20;
  h = h || 16;
  d = d || 2;
  // 2" of padding on every side for a boxed canvas.
  const length = Math.max(w, h) + 4;
  const width = Math.min(w, h) + 4;
  const height = d + 4;
  // Estimated packed weight when none is set in the dashboard.
  const lbs = art.weight_lbs || Math.max(5, Math.round(w * h * 0.006 + 4));
  return { length, width, height, weight: lbs * 16, lbs };
}

interface EasyPostRate {
  carrier: string;
  service: string;
  rate: string;
  delivery_days?: number | null;
}

async function cheapestRate(
  art: Artwork,
  to: QuoteAddress,
  country: string
): Promise<{ cents: number; carrier: string; service: string; days: number | null }> {
  const apiKey = process.env.EASYPOST_API_KEY;
  if (!apiKey) throw new Error("EASYPOST_API_KEY is not set");
  if (!ORIGIN_ADDRESS.street1 || !ORIGIN_ADDRESS.zip) throw new Error("Origin address is not set");

  const parcel = parcelFor(art);
  const shipment: Record<string, unknown> = {
    from_address: { ...ORIGIN_ADDRESS },
    to_address: {
      name: to.name || "Customer",
      street1: to.line1 || "",
      street2: to.line2 || "",
      city: to.city || "",
      state: to.state || "",
      zip: to.postalCode || "",
      country,
    },
    parcel: {
      length: parcel.length,
      width: parcel.width,
      height: parcel.height,
      weight: parcel.weight,
    },
  };

  if (country !== "US") {
    shipment.customs_info = {
      contents_type: "merchandise",
      restriction_type: "none",
      eel_pfc: "NOEEI 30.37(a)",
      customs_items: [
        {
          description: art.type === "print" ? "Art print" : "Original oil painting on canvas",
          quantity: 1,
          weight: parcel.weight,
          value: Math.max(1, Math.round((art.price || 0) / 100)),
          hs_tariff_number: art.type === "print" ? "491191" : "970191",
          origin_country: "US",
        },
      ],
    };
  }

  const res = await fetch("https://api.easypost.com/v2/shipments", {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${apiKey}:`)}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ shipment }),
  });
  if (!res.ok) throw new Error(`EasyPost ${res.status}`);
  const data = (await res.json()) as { rates?: EasyPostRate[] };
  const rates = (data.rates || [])
    .map((r) => ({ ...r, cents: Math.round(parseFloat(r.rate) * 100) }))
    .filter((r) => Number.isFinite(r.cents) && r.cents > 0)
    .sort((a, b) => a.cents - b.cents);
  const preferred = rates.filter((r) => PREFERRED_CARRIERS.test(r.carrier));
  const pick = preferred[0] || rates[0];
  if (!pick) throw new Error("No rates returned");
  return {
    cents: pick.cents,
    carrier: pick.carrier,
    service: pick.service,
    days: pick.delivery_days ?? null,
  };
}

function carrierLabel(carrier: string): string {
  if (/fedex/i.test(carrier)) return "FedEx";
  if (/ups/i.test(carrier)) return "UPS";
  if (/usps/i.test(carrier)) return "USPS";
  return carrier;
}

export async function quoteShipping(
  items: Array<{ productId: string }>,
  address: QuoteAddress
): Promise<ShippingQuoteResult> {
  const country = normCountry(address.country);
  const isUS = country === "US";

  const [originals, prints] = await Promise.all([
    getPublicArtworks("original"),
    getPublicArtworks("print"),
  ]);
  const all = [...originals, ...prints];
  const arts = items
    .map((i) => all.find((a) => a.id === i.productId))
    .filter((a): a is Artwork => !!a);

  if (isUS && isBigIslandZip(address.postalCode)) {
    const hasLarge = arts.some((a) => !isSmallPainting(a));
    return {
      blocked: false,
      shippingCost: 0,
      shippingLabel: hasLarge ? "Free island-wide delivery" : "Free shipping",
    };
  }

  // Which paintings the buyer pays shipping on.
  const charged = isUS ? arts.filter((a) => !isSmallPainting(a)) : arts;
  if (charged.length === 0) {
    return { blocked: false, shippingCost: 0, shippingLabel: "Free shipping" };
  }

  try {
    const quotes = await Promise.all(charged.map((a) => cheapestRate(a, address, country)));
    const total = quotes.reduce((sum, q) => sum + q.cents, 0);
    const carriers = Array.from(new Set(quotes.map((q) => carrierLabel(q.carrier))));
    const days = quotes.every((q) => q.days != null)
      ? Math.max(...quotes.map((q) => q.days as number))
      : null;
    const freeNote = isUS && charged.length < arts.length ? ", smaller pieces ship free" : "";
    return {
      blocked: false,
      shippingCost: total,
      shippingLabel: `${carriers.join(" + ")} shipping${freeNote}`,
      deliveryDays: days,
    };
  } catch (err) {
    console.error("EasyPost quote failed:", err);
    if (isUS) {
      return {
        blocked: false,
        shippingCost: FLAT_LARGE_US_CENTS,
        shippingLabel: "Flat-rate shipping (large painting)",
      };
    }
    return {
      blocked: true,
      reason:
        "We couldn't get an international shipping price for this address. Please contact Deona directly so she can arrange shipping for your order.",
      shippingCost: 0,
      shippingLabel: "Contact for international shipping",
    };
  }
}
