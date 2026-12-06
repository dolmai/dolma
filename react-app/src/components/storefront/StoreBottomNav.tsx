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
      <a href="#home" className={tw(showHome ? "bottom-nav-link is-active" : "bottom-nav-link")} aria-current={showHome ? "page" : undefined} data-bottom-nav="home" onClick={event => { event.preventDefault(); onHome(); }}>
        <Glyph kind="home" /><span>الرئيسية</span>
      </a>
      <button style={{ display: currentHash === "about" ? "none" : undefined }} className={tw(totalQty ? "cart-fab bottom-nav-cart has-items" : "cart-fab bottom-nav-cart")} type="button" id="open-cart" aria-label="فتح سلة الطلبات" onClick={onOpenCart}>
        <Glyph kind="cart" className={tw("cart-fab-icon")} />
        <span className={tw("cart-fab-label")}>السلة</span>
        <span hidden={totalQty === 0} className={tw("cart-count")} id="cart-count">{totalQty || ""}</span>
      </button>
      <a href="/account/" className={tw(currentHash === "about" ? "bottom-nav-link is-active" : "bottom-nav-link")} aria-current={currentHash === "about" ? "page" : undefined} data-bottom-nav="account">
        <Glyph kind="user" /><span>حسابي</span>
      </a>
    </nav>
  );
}
