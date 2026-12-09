import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import type { CartItem } from "../types";

export function useCartActions(
  cart: CartItem[],
  setCart: Dispatch<SetStateAction<CartItem[]>>,
) {
  const [lastRemovedCartItem, setLastRemovedCartItem] = useState<CartItem | null>(null);

  const quantityFor = (id: string): number =>
    cart.find(item => item.productId === id)?.quantity || 0;

  const setQuantity = (id: string, requestedQuantity: number): void => {
    const quantity = Math.min(99, Math.max(0, requestedQuantity));
    setCart([
      ...cart.filter(item => item.productId !== id),
      ...(quantity > 0 ? [{ productId: id, quantity }] : []),
    ]);
  };

  const removeCartItem = (id: string): void => {
    const item = cart.find(cartItem => cartItem.productId === id);
    if (!item) return;
    setLastRemovedCartItem(item);
    setCart(cart.filter(cartItem => cartItem.productId !== id));
  };

  const clearCart = (): void => {
    setCart([]);
    setLastRemovedCartItem(null);
  };

  const undoRemoveCartItem = (): void => {
    if (!lastRemovedCartItem) return;
    setCart(current => {
      const existing = current.find(item => item.productId === lastRemovedCartItem.productId);
      return existing
        ? current.map(item => item.productId === lastRemovedCartItem.productId
          ? { ...item, quantity: Math.min(99, item.quantity + lastRemovedCartItem.quantity) }
          : item)
        : [...current, lastRemovedCartItem];
    });
    setLastRemovedCartItem(null);
  };

  useEffect(() => {
    if (!lastRemovedCartItem) return;
    const timer = window.setTimeout(() => setLastRemovedCartItem(null), 5000);
    return () => window.clearTimeout(timer);
  }, [lastRemovedCartItem]);

  return {
    quantityFor,
    setQuantity,
    removeCartItem,
    clearCart,
    undoRemoveCartItem,
    lastRemovedCartItem,
    setLastRemovedCartItem,
  };
}
