import { describe, it, expect } from "vitest";
import { mapProduct, toCents, variantLabel, syncVariantIdFrom } from "@/lib/printful/catalog";

describe("printful catalog helpers", () => {
  it("converts prices to cents", () => {
    expect(toCents("25.00")).toBe(2500);
    expect(toCents("19.99")).toBe(1999);
    expect(toCents(null)).toBe(0);
    expect(toCents("abc")).toBe(0);
    expect(toCents("0.00")).toBe(0);
  });

  it("strips the product name from variant names", () => {
    expect(variantLabel("Sunset Glow", "Sunset Glow - 12″×16″")).toBe("12″×16″");
    expect(variantLabel("Sunset Glow", "Sunset Glow / 18″×24″")).toBe("18″×24″");
    expect(variantLabel("Sunset Glow", "Other 8x10")).toBe("Other 8x10");
  });

  it("reads sync variant IDs only from pf- product IDs", () => {
    expect(syncVariantIdFrom("pf-123")).toBe(123);
    expect(syncVariantIdFrom("pf-abc")).toBeNull();
    expect(syncVariantIdFrom("sunset-glow")).toBeNull();
  });

  it("keeps only synced, priced USD variants", () => {
    const product = mapProduct(
      { id: 1, name: "Sunset Glow", thumbnail_url: "https://files.cdn.printful.com/t.png" },
      [
        { id: 10, name: "Sunset Glow - 12x16", synced: true, retail_price: "45.00", currency: "USD" },
        { id: 11, name: "Sunset Glow - 18x24", synced: true, retail_price: null, currency: "USD" },
        { id: 12, name: "Sunset Glow - 24x36", synced: false, retail_price: "90.00", currency: "USD" },
        { id: 13, name: "Sunset Glow - 30x40", synced: true, retail_price: "120.00", currency: "EUR" },
        { id: 14, name: "Sunset Glow - 8x10", synced: true, retail_price: "20.00", currency: "USD", is_ignored: true },
      ]
    );
    expect(product?.variants.map((v) => v.productId)).toEqual(["pf-10"]);
    expect(product?.variants[0]).toMatchObject({ label: "12x16", price: 4500 });
  });

  it("returns null when nothing is priced", () => {
    expect(
      mapProduct({ id: 2, name: "X", thumbnail_url: null }, [
        { id: 20, name: "X - 8x10", synced: true, retail_price: "0.00", currency: "USD" },
      ])
    ).toBeNull();
  });
});
