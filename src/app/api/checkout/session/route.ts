import { NextRequest, NextResponse } from "next/server";
import { createCheckoutSession } from "@/lib/services/stripe";
import { resolveCartItems } from "@/lib/services/cart";
import { calculateTax } from "@/lib/services/tax";
import { db } from "@/lib/db/client";
import { productShipping } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { v4 as uuid } from "uuid";
import { quoteShipping } from "@/lib/shipping/quote";
import type { CartItem } from "@/lib/types/cart";
import { getPublicArtworks } from "@/lib/blob-store";

/**
 * POST /api/checkout/session
 * Creates a Stripe Checkout Session.
 * Body: {
 *   items: [{ productId, quantity }],
 *   shippingCost: number (cents),
 *   shippingMethod: string
 * }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { items, address } = body;

    if (!items || items.length === 0) {
      return NextResponse.json({ error: "Cart items required" }, { status: 400 });
    }

    if (!address?.postalCode || !address?.country) {
      return NextResponse.json(
        { error: "Shipping address required" },
        { status: 400 }
      );
    }

    // Price shipping on the server so the amount can't be changed in the browser.
    const quote = await quoteShipping(items, address);
    if (quote.blocked) {
      return NextResponse.json({ error: quote.reason }, { status: 400 });
    }
    const shippingCost = quote.shippingCost;
    const shippingMethod = quote.shippingLabel;
    const shippingCountry = String(address.country).trim().toUpperCase().slice(0, 2);

    // Resolve prices: the dashboard's shipping table first, then the price
    // shown on the painting itself. Sold paintings can't be bought.
    const [originals, prints] = await Promise.all([
      getPublicArtworks("original"),
      getPublicArtworks("print"),
    ]);
    const artById = new Map([...originals, ...prints].map((a) => [a.id, a]));
    const priceMap: Record<string, number> = {};
    for (const item of items) {
      const art = artById.get(item.productId);
      if (art?.status === "sold") {
        return NextResponse.json(
          { error: `${art.title} has already sold` },
          { status: 400 }
        );
      }
      const [shipping] = await db
        .select()
        .from(productShipping)
        .where(eq(productShipping.productId, item.productId))
        .limit(1);

      const price = shipping?.price || art?.price;
      if (!price) {
        return NextResponse.json(
          { error: `No price set for product: ${item.productId}` },
          { status: 400 }
        );
      }
      priceMap[item.productId] = price;
    }

    // Build cart items with prices
    // Titles and photos come from the live painting list (the old
    // hard-coded list has stale titles and is missing newer paintings).
    const resolvedItems: CartItem[] = items.flatMap(
      (item: { productId: string; quantity: number }) => {
        const art = artById.get(item.productId);
        if (art) {
          return [
            {
              productId: item.productId,
              quantity: art.type === "original" ? 1 : item.quantity || 1,
              title: art.title,
              imageUrl: art.imageUrl,
              price: priceMap[item.productId],
              type: art.type,
            } as CartItem,
          ];
        }
        return resolveCartItems([item], priceMap);
      }
    );
    const subtotal = resolvedItems.reduce(
      (sum, i) => sum + i.price * i.quantity,
      0
    );

    // Tax: 4.5% Hawaii GET only when shipping to Hawaii
    const shipState: string = shippingCountry === "US" ? address?.state || "" : "";
    const tax = calculateTax(subtotal, shipState);

    const orderId = uuid();
    // Send buyers back to the address they bought from.
    const baseUrl = new URL(req.url).origin;

    const session = await createCheckoutSession({
      items: resolvedItems.map((item) => ({
        title: item.title,
        imageUrl: item.imageUrl,
        unitPrice: item.price,
        quantity: item.quantity,
      })),
      shippingCost,
      shippingMethod,
      shippingCountry,
      taxAmount: tax.taxAmount,
      successUrl: `${baseUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${baseUrl}/checkout?cancelled=true`,
      metadata: {
        orderId,
        items: JSON.stringify(
          items.map((i: { productId: string; quantity: number }) => ({
            pid: i.productId,
            qty: i.quantity,
          }))
        ),
        shippingMethod,
        shippingCost: String(shippingCost),
        subtotal: String(subtotal),
        taxAmount: String(tax.taxAmount),
        shipState,
      },
    });

    return NextResponse.json({
      sessionId: session.id,
      url: session.url,
    });
  } catch (error) {
    console.error("Checkout session error:", error);
    return NextResponse.json(
      { error: "Failed to create checkout session" },
      { status: 500 }
    );
  }
}
