import { useEffect } from "react";
import type { Category, Product } from "../../types";
import { Card } from "./StorefrontPrimitives";

type Props = {
  category: Category | null;
  products: Product[];
  quantityFor: (id: string) => number;
  favorites: string[];
  pendingFavorites?: string[];
  onSetQuantity: (id: string, quantity: number) => void;
  onToggleFavorite: (id: string) => void | Promise<void>;
};

export default function CategoryProductList({
  category,
  products,
  quantityFor,
  favorites,
  pendingFavorites = [],
  onSetQuantity,
  onToggleFavorite,
}: Props) {
  useEffect(() => {
    const cards = Array.from(
      document.querySelectorAll<HTMLElement>("#subpage #items > .store-product-card")
    );

    if (!("IntersectionObserver" in window)) {
      cards.forEach(card => card.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, {
      root: null,
      rootMargin: "0px 0px 8% 0px",
      threshold: 0.01,
    });

    cards.forEach(card => observer.observe(card));
    return () => observer.disconnect();
  }, [category?.id, products]);

  if (!category) return null;

  return (
    <>
      {(category.ingredients?.length ?? 0) > 0 && (
        <div className="ingredients-panel">
          <h2>المكونات:</h2>
          <div className="ingredients-list">
            {(category.ingredients ?? []).map(ingredient => <p key={ingredient}>{ingredient}</p>)}
          </div>
        </div>
      )}
      {products.map(product => (
        <Card
          key={product.id}
          product={product}
          qty={quantityFor(product.id)}
          favorite={favorites.includes(product.id)}
          favoritePending={pendingFavorites.includes(product.id)}
          add={() => onSetQuantity(product.id, quantityFor(product.id) + 1)}
          change={quantity => onSetQuantity(product.id, quantity)}
          toggle={() => void onToggleFavorite(product.id)}
        />
      ))}
    </>
  );
}
