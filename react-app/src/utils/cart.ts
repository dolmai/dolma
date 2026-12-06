import { findProduct } from "../data/catalog";
import type { CartItem } from "../types";

export function sanitizeCart(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return [];

  const cleaned = new Map<string, number>();
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const productId = typeof item.productId === "string"
      ? item.productId
      : typeof item.id === "string" ? item.id : "";
    if (!productId || !findProduct(productId)) continue;

    const quantity = Number(item.quantity ?? item.qty);
    if (!Number.isInteger(quantity) || quantity < 1) continue;
    cleaned.set(productId, Math.min(99, (cleaned.get(productId) || 0) + quantity));
  }
  return Array.from(cleaned, ([productId, quantity]) => ({ productId, quantity }));
}
