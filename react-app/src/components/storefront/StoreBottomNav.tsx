import { CircleUserRound, ShoppingBasket } from "lucide-react";
import { tw } from "../../tailwind";
import { Glyph } from "./StorefrontPrimitives";

type Props = {
  currentHash: string;
  showHome: boolean;
  totalQty: number;
  onHome: () => void;
  onOpenCart: () => void;
};

export default function StoreBottomNav({ currentHash, showHome, totalQty, onHome, onOpenCart }: Props) {
  return (
    <nav className={tw("app-bottom-nav")} aria-label="تنقل المتجر" dir="rtl">
      <a
        href="#home"
        className={tw(showHome ? "bottom-nav-link is-active" : "bottom-nav-link")}
        aria-label="الرئيسية"
        title="الرئيسية"
        aria-current={showHome ? "page" : undefined}
        data-bottom-nav="home"
        onClick={event => { event.preventDefault(); onHome(); }}
      >
        <Glyph kind="home" />
      </a>

      <button
        style={{ display: currentHash === "about" ? "none" : undefined }}
        className={tw("bottom-nav-link bottom-nav-cart-button")}
        type="button"
        id="open-cart"
        aria-label={totalQty > 0 ? `السلة، ${totalQty} منتجات` : "السلة"}
        title="السلة"
        onClick={onOpenCart}
      >
        <ShoppingBasket className={tw("cart-nav-icon")} size={24} strokeWidth={1.9} aria-hidden="true" />
        <span hidden={totalQty === 0} className={tw("bottom-nav-cart-badge")} id="cart-count">
          {totalQty > 99 ? "99+" : totalQty}
        </span>
      </button>

      <a
        href="/account/"
        className={tw(currentHash === "about" ? "bottom-nav-link is-active" : "bottom-nav-link")}
        aria-label="حسابي"
        title="حسابي"
        aria-current={currentHash === "about" ? "page" : undefined}
        data-bottom-nav="account"
      >
        <CircleUserRound size={24} strokeWidth={1.9} aria-hidden="true" />
      </a>
    </nav>
  );
}
