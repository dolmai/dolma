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

function flyProductToCart(button: HTMLButtonElement, productImage: HTMLImageElement | null) {
  const target = document.querySelector<HTMLElement>("#open-cart");
  if (!target || !productImage || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const from = productImage.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (!from.width || !from.height || !to.width || !to.height) return;

  const flyer = productImage.cloneNode(true) as HTMLImageElement;
  Object.assign(flyer.style, {
    position: "fixed",
    zIndex: "10050",
    left: `${from.left}px`,
    top: `${from.top}px`,
    width: `${from.width}px`,
    height: `${from.height}px`,
    maxWidth: "none",
    margin: "0",
    objectFit: "contain",
    pointerEvents: "none",
    transformOrigin: "center center",
    filter: "drop-shadow(0 12px 14px rgba(24, 42, 26, .22))",
    willChange: "transform, opacity",
  });
  document.body.appendChild(flyer);

  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const animation = flyer.animate([
    { transform: "translate3d(0,0,0) scale(1) rotate(0deg)", opacity: 1, offset: 0 },
    { transform: `translate3d(${dx * .42}px,${dy * .30 - 34}px,0) scale(.76) rotate(-7deg)`, opacity: 1, offset: .38 },
    { transform: `translate3d(${dx}px,${dy}px,0) scale(.12) rotate(12deg)`, opacity: .12, offset: 1 },
  ], { duration: 680, easing: "cubic-bezier(.22,.78,.25,1)", fill: "forwards" });

  button.dataset.flyActive = "true";
  animation.onfinish = () => {
    flyer.remove();
    delete button.dataset.flyActive;
    target.classList.add("is-cart-arrival");
    window.setTimeout(() => target.classList.remove("is-cart-arrival"), 520);
  };
  animation.oncancel = () => flyer.remove();
}

export function ProductCard({ product, qty, favorite, favoritePending = false, add, change, toggle }: Props) {
  const categoryKey = product.id.split("-")[0];
  const isGrapeBox =
    product.id.startsWith("grape-") || (product.categoryLabel ?? "").includes("ورق عنب");

  return (
    <article className="store-product-card" data-product-id={product.id}>
      <div className="store-product-card__media">
        {product.image ? (
          <img
            className="store-product-card__image is-loading"
            onLoad={event => event.currentTarget.classList.remove("is-loading")}
            onError={event => event.currentTarget.classList.remove("is-loading")}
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
            <button type="button" className="store-product-card__add" onPointerDown={event => {
              const card = event.currentTarget.closest(".store-product-card");
              const image = card?.querySelector<HTMLImageElement>(".store-product-card__image:not(.store-product-card__image--empty)") ?? null;
              flyProductToCart(event.currentTarget, image);
            }}
            onClick={add}>
              <Glyph kind="cart" />
              <span>أضف للسلة</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
