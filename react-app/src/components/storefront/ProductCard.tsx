import { money } from "../../data/catalog";
import type { Product } from "../../types";
import { Glyph } from "./Glyph";

type Props = {
  product: Product;
  qty: number;
  favorite: boolean;
  favoritePending?: boolean;
  add: () => void;
  change: (quantity: number) => void;
  toggle: () => void;
};

export function ProductCard({ product, qty, favorite, favoritePending = false, add, change, toggle }: Props) {
  const categoryKey = product.id.split("-")[0];
  const isGrapeBox =
    product.id.startsWith("grape-") || (product.categoryLabel ?? "").includes("ورق عنب");

  return (
    <article className="store-product-card" data-product-id={product.id}>
      <div className="store-product-card__media">
        {product.image ? (
          <img
            className="store-product-card__image is-loading"\n            onLoad={event => event.currentTarget.classList.remove("is-loading")}\n            onError={event => event.currentTarget.classList.remove("is-loading")}
            src={product.image}
            alt={product.name}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="store-product-card__image store-product-card__image--empty" aria-hidden="true" />
        )}
        <div className="store-product-card__name">
          <b>{product.name}</b>
        </div>
      </div>

      <div className="store-product-card__info">
        {isGrapeBox && (
          <span className="store-product-card__detail">
            سعة البوكس ثابتة حسب الحجم المكتوب؛ اختر عدد البوكسات المطلوبة
          </span>
        )}
        {product.detail && (
          <span className="store-product-card__detail">{product.detail}</span>
        )}

        <strong className="store-product-card__price">{money(product.price)}</strong>

        <button
          type="button"
          className={favorite
            ? "store-product-card__favorite is-favorite"
            : "store-product-card__favorite"}
          onClick={toggle}
          disabled={favoritePending}
          aria-busy={favoritePending}
          aria-pressed={favorite}
        >
          <span aria-hidden="true"><Glyph kind="heart" /></span>
          <span>{favoritePending ? "جارٍ الحفظ..." : favorite ? "محفوظ بمفضلتك" : "حفظ بالمفضلة"}</span>
        </button>

        <div className="store-product-card__action" data-product-action data-cart-key={categoryKey}>
          {qty > 0 ? (
            <>
              <div
                className="store-product-card__quantity-control"
                aria-label={isGrapeBox ? "عدد البوكسات في السلة" : "الكمية في السلة"}
              >
                <button
                  type="button"
                  aria-label="زيادة الكمية"
                  disabled={qty >= 99}
                  onClick={() => change(Math.min(99, qty + 1))}
                >
                  <Glyph kind="plus" />
                </button>
                <strong className="store-product-card__quantity-number" aria-live="polite">
                  {qty}
                </strong>
                <button
                  type="button"
                  aria-label="تقليل الكمية"
                  onClick={() => change(Math.max(0, qty - 1))}
                >
                  <Glyph kind="minus" />
                </button>
              </div>
            </>
          ) : (
            <button type="button" className="store-product-card__add" onClick={add}>
              <Glyph kind="cart" />
              <span>أضف للسلة</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
