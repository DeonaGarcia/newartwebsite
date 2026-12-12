import { NextRequest, NextResponse } from "next/server";
import { quoteShipping } from "@/lib/shipping/quote";

export const dynamic = "force-dynamic";

/**
 * POST /api/shipping/eligibility
 * Body: { items: [{ productId, quantity }], address: ShippingAddress }
 *
 * Returns the shipping price for this cart and address. See
 * src/lib/shipping/quote.ts for the rules (free small paintings in the US,
 * free on the Big Island, live UPS/FedEx rates via EasyPost otherwise).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await quoteShipping(body.items || [], body.address || {});
    return NextResponse.json(result);
  } catch (error) {
    console.error("Shipping quote failed:", error);
    return NextResponse.json(
      { error: "Failed to determine shipping" },
      { status: 500 }
    );
  }
}
