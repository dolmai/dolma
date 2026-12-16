import { useEffect } from "react";\nimport type { Category, Product } from "../../types";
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
