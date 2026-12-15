import { CircleUserRound, ShoppingBasket } from "lucide-react";
import { Glyph } from "./StorefrontPrimitives";
import "./storefront-redesign.css";

type Props = {
  currentHash: string;
  showHome: boolean;
  totalQty: number;
  onHome: () => void;
  onOpenCart: () => void;
};

export default function StoreBottomNav({ currentHash, showHome, totalQty, onHome, onOpenCart }: Props) {
  return (
    <nav className="dx-store-bottom-nav" aria-label="تنقل المتجر" dir="rtl">
      <a
        href="#home"
        className="dx-bottom-nav-link"
        aria-label="الرئيسية"
        title="الرئيسية"
        aria-current={showHome ? "page" : undefined}
        data-bottom-nav="home"
        onClick={event => { event.preventDefault(); onHome(); }}
      >
        <Glyph kind="home" />
        <span>الرئيسية</span>
      </a>

      <button
        style={{ display: currentHash === "about" ? "none" : undefined }}
        className="dx-bottom-nav-link dx-cart-button shimmer"
        type="button"
        id="open-cart"
        aria-label={totalQty > 0 ? `السلة، ${totalQty} منتجات` : "السلة"}
        title="السلة"
        onClick={onOpenCart}
      >
        <ShoppingBasket className="dx-cart-icon" size={26} strokeWidth={1.9} aria-hidden="true" />
        <span hidden={totalQty === 0} className="dx-cart-badge" id="cart-count">
          {totalQty > 99 ? "99+" : totalQty}
        </span>
        <span>السلة</span>
      </button>

      <a
        href="/account/"
        className="dx-bottom-nav-link"
        aria-label="حسابي"
        title="حسابي"
        aria-current={currentHash === "about" ? "page" : undefined}
        data-bottom-nav="account"
      >
        <CircleUserRound size={24} strokeWidth={1.9} aria-hidden="true" />
        <span>حسابي</span>
      </a>
    </nav>
  );
}
