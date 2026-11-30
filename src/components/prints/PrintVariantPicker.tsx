"use client";

import { useState } from "react";
import { useCart } from "@/components/cart/CartProvider";

interface Variant {
  productId: string;
  label: string;
  price: number; // cents
  imageUrl: string;
}

interface PrintVariantPickerProps {
  productName: string;
  variants: Variant[];
  initialProductId?: string;
}

/** Size picker + Add to Cart for a Printful print. */
export function PrintVariantPicker({
  productName,
  variants,
  initialProductId,
}: PrintVariantPickerProps) {
  const { addItem } = useCart();
  const [selectedId, setSelectedId] = useState(
    variants.find((v) => v.productId === initialProductId)?.productId ??
      variants[0]?.productId
  );
  const selected = variants.find((v) => v.productId === selectedId);
  if (!selected) return null;

  return (
    <div className="flex flex-col gap-3">
      {variants.length > 1 ? (
        <label className="text-sm text-ocean-deep/70">
          <span className="sr-only">Size</span>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full border border-border bg-pearl px-3 py-2 text-ocean-deep"
          >
            {variants.map((v) => (
              <option key={v.productId} value={v.productId}>
                {v.label} ({"$"}{(v.price / 100).toFixed(2)})
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p className="text-sm text-ocean-deep/70">{selected.label}</p>
      )}
      <p className="text-turquoise">{"$"}{(selected.price / 100).toFixed(2)}</p>
      <button
        onClick={() =>
          addItem(selected.productId, {
            title: `${productName} (${selected.label})`,
            imageUrl: selected.imageUrl,
            price: selected.price,
            type: "print",
          })
        }
        className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium tracking-wider uppercase bg-turquoise-deep text-ocean-deep hover:bg-turquoise active:scale-[0.97] transition-all duration-300 cursor-pointer"
      >
        Add to Cart
      </button>
    </div>
  );
}
