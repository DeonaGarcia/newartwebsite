/**
 * Tax Calculator
 * Hawaii GET at 4.5%, charged only on orders shipping to Hawaii.
 * Orders shipping outside Hawaii are charged no tax.
 */

import { HAWAII_TAX_RATE } from "@/lib/config/shipping";

export interface TaxCalculation {
  subtotal: number;        // cents
  taxRate: number;         // decimal
  taxAmount: number;       // cents
  taxLabel: string;
}

/** True when a shipping state is Hawaii ("HI" or "Hawaii"). */
export function isHawaii(state?: string | null): boolean {
  const s = (state || "").trim().toUpperCase();
  return s === "HI" || s === "HAWAII";
}

/**
 * Calculate tax on an order for the given shipping state.
 */
export function calculateTax(
  subtotalCents: number,
  shipState?: string | null
): TaxCalculation {
  const rate = isHawaii(shipState) ? HAWAII_TAX_RATE : 0;
  return {
    subtotal: subtotalCents,
    taxRate: rate,
    taxAmount: Math.round(subtotalCents * rate),
    taxLabel: "Hawaii GET (4.5%)",
  };
}

/**
 * Format cents to dollars string.
 */
export function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}
