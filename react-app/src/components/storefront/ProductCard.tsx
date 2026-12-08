import { tw } from "../../tailwind";
import { Heart } from "lucide-react";
import { money, products } from "../../data/catalog";
import { Glyph } from "./Glyph";

export function ProductCard({
  product,
  qty,
  favorite,
  add,
  change,
  toggle,
}: {
  product: (typeof products)[number];
  qty: number;
  favorite: boolean;
  add: () => void;
  change: (quantity: number) => void;
  toggle: () => void;
}) {
  const isGrapeBox = product.id.startsWith("grape-");
  const categoryKey = product.id.split("-")[0];
  const horizontal = ["dolma", "grape", "lahanah"].includes(categoryKey);
  const favoriteButton = (
    <button
      type="button"
      className={tw(favorite ? "product-favorite-toggle is-favorite" : "product-favorite-toggle")}
      onClick={toggle}
      aria-pressed={favorite}
    >
      <span aria-hidden="true"><Heart size={20} /></span>
      <span>{favorite ? "محفوظ بمفضلتك" : "حفظ بالمفضلة"}</span>
    </button>
  );
  const quantity = (
    <>
      <span className={tw("card-quantity-label")}>{isGrapeBox ? "عدد البوكسات" : "الكمية"}</span>
      <div className={tw("card-quantity-control")} aria-label={isGrapeBox ? "عدد البوكسات في السلة" : "الكمية في السلة"}>
        <button type="button" aria-label="زيادة الكمية" disabled={qty >= 99} onClick={() => change(Math.min(99, qty + 1))}>
          <Glyph kind="plus" />
        </button>
        <strong className={tw("card-quantity-number")} aria-live="polite">{qty}</strong>
        <button type="button" aria-label="تقليل الكمية" onClick={() => change(Math.max(0, qty - 1))}>
          <Glyph kind="minus" />
        </button>
      </div>
    </>
  );
  const cartAction = (
    <div className={tw("product-action")} data-product-action data-cart-key={categoryKey}>
      {qty ? quantity : (
        <button type="button" className={tw("add-cart-btn")} onClick={add}>
          <Glyph kind="cart" className={tw("add-cart-icon")} />
          <span>أضف للسلة</span>
        </button>
      )}
    </div>
  );

  if (horizontal) {
    return (
      <article className={tw("item product-card dolma-horizontal-card dolma-layout-card")} data-product-id={product.id}>
        <div className={tw("dolma-product-media")}>
          {product.image ? (
            <img className={tw("dolma-product-image")} src={product.image} alt={product.name} loading="lazy" decoding="async" />
          ) : (
            <div className={tw("dolma-product-image")} aria-hidden="true" />
          )}
          <div className={tw("dolma-product-name")}><b>{product.name}</b></div>
        </div>
        <div className={tw("dolma-product-info")}>
          {isGrapeBox && <span className={tw("product-detail")}>سعة البوكس ثابتة حسب الحجم المكتوب؛ اختر عدد البوكسات المطلوبة</span>}
          {product.detail && <span className={tw("product-detail")}>{product.detail}</span>}
          <strong className={tw("product-price")}>{money(product.price)}</strong>
          {favoriteButton}
          {cartAction}
        </div>
      </article>
    );
  }

  return (
    <article className={tw("item product-card")} data-product-id={product.id}>
      {product.image && <img className={tw("dolma-product-image")} src={product.image} alt={product.name} loading="lazy" decoding="async" />}
      <b>{product.name}</b>
      {isGrapeBox && <span className={tw("product-detail")}>سعة البوكس ثابتة حسب الحجم المكتوب؛ اختر عدد البوكسات المطلوبة</span>}
      {product.detail && <span className={tw("product-detail")}>{product.detail}</span>}
      <strong className={tw("product-price")}>{money(product.price)}</strong>
      {favoriteButton}
      {qty ? quantity : cartAction}
    </article>
  );
}
