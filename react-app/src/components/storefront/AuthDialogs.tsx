import { tw } from "../../tailwind";
import { CheckCircle, Heart, X } from "lucide-react";

type Props = {
  favoritesOpen: boolean;
  isClosing?: boolean;
  onCloseFavorites: () => void;
  onExitComplete?: () => void;
};

export default function AuthDialogs({ favoritesOpen, isClosing = false, onCloseFavorites, onExitComplete }: Props) {
  if (!favoritesOpen) return null;

  return (
    <div className={`${tw("favorite-auth-backdrop")}${isClosing ? " is-closing" : ""}`}
      onAnimationEnd={event => { if (event.target === event.currentTarget && event.animationName === "dolmaDialogOverlayOut") onExitComplete?.(); }} onMouseDown={event => {
      if (event.target === event.currentTarget) onCloseFavorites();
    }}>
      <section className={tw("favorite-auth-dialog")} role="dialog" aria-modal="true" aria-labelledby="favorite-auth-title">
        <button type="button" className={tw("favorite-auth-close")} onClick={onCloseFavorites} aria-label="إغلاق">
          <X size={21}/>
        </button>
        <span className={tw("favorite-auth-mark")}><Heart size={30}/></span>
        <span className={tw("favorite-auth-kicker")}>مزايا حسابك</span>
        <h2 id="favorite-auth-title">خلّي اختياراتك محفوظة إلك</h2>
        <p>أنشئ حسابك حتى تحفظ أصنافك المفضلة وترجعلها بأي وقت، وتتابع طلباتك وحالة كل طلب من الاستلام لحد التوصيل.</p>
        <div className={tw("favorite-auth-benefits")}>
          <span><CheckCircle size={19}/> مفضلتك تبقى مرتبطة بحسابك</span>
          <span><CheckCircle size={19}/> متابعة حالة طلباتك بسهولة</span>
          <span><CheckCircle size={19}/> الوصول لخدمات الدعم والدردشة عند توفرها</span>
        </div>
        <a className={tw("favorite-auth-primary")} href="/account/?mode=signup">إنشاء حساب ومتابعة</a>
        <a className={tw("favorite-auth-secondary")} href="/account/">عندي حساب — تسجيل الدخول</a>
        <small>تسجيل آمن بالبريد الإلكتروني ورمز تحقق.</small>
      </section>
    </div>
  );
}
