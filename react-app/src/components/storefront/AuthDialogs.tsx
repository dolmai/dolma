import { tw } from "../../tailwind";
import { CheckCircle, Heart, UserRound, X } from "lucide-react";

type Props = {
  checkoutOpen: boolean;
  favoritesOpen: boolean;
  onCloseCheckout: () => void;
  onCloseFavorites: () => void;
};

export default function AuthDialogs({
  checkoutOpen,
  favoritesOpen,
  onCloseCheckout,
  onCloseFavorites,
}: Props) {
  return (
    <>
      {checkoutOpen&&<div className={tw("favorite-auth-backdrop")} onMouseDown={event=>{if(event.target===event.currentTarget)onCloseCheckout();}}><section className={tw("favorite-auth-dialog checkout-auth-dialog")} role="dialog" aria-modal="true" aria-labelledby="checkout-auth-title"><button type="button" className={tw("favorite-auth-close")} onClick={()=>onCloseCheckout()} aria-label="إغلاق"><X size={21}/></button><span className={tw("favorite-auth-mark")}><UserRound size={30}/></span><span className={tw("favorite-auth-kicker")}>حسابك مع دولمة ست البيت</span><h2 id="checkout-auth-title">خلّ طلبك مرتبط بحسابك</h2><p>أنشئ حساب أو سجّل دخولك حتى نثبت طلبك باسمك، وتكدر تتابع حالة التجهيز والتوصيل من مكان واحد. ومن نطلق الدردشة، راح تكون متاحة من حسابك همين.</p><div className={tw("favorite-auth-benefits")}><span><CheckCircle size={19}/> متابعة حالة الطلب خطوة بخطوة</span><span><CheckCircle size={19}/> حفظ بياناتك وعناوين التوصيل</span><span><CheckCircle size={19}/> قناة الدردشة مع المتجر مستقبلاً</span></div><a className={tw("favorite-auth-primary")} href="/account/?mode=signup&returnTo=checkout">إنشاء حساب ومتابعة الطلب</a><a className={tw("favorite-auth-secondary")} href="/account/?returnTo=checkout">عندي حساب — تسجيل الدخول</a><small>ما راح تنحذف سلتك؛ تبقى محفوظة وترجع تكمل بعد تسجيل الدخول.</small></section></div>}{favoritesOpen&&<div className={tw("favorite-auth-backdrop")} onMouseDown={event=>{if(event.target===event.currentTarget)onCloseFavorites();}}><section className={tw("favorite-auth-dialog")} role="dialog" aria-modal="true" aria-labelledby="favorite-auth-title"><button type="button" className={tw("favorite-auth-close")} onClick={()=>onCloseFavorites()} aria-label="إغلاق"><X size={21}/></button><span className={tw("favorite-auth-mark")}><Heart size={30}/></span><span className={tw("favorite-auth-kicker")}>مزايا حسابك</span><h2 id="favorite-auth-title">خلّي اختياراتك محفوظة إلك</h2><p>أنشئ حسابك حتى تحفظ أصنافك المفضلة وترجعلها بأي وقت، وتتابع طلباتك وحالة كل طلب من الاستلام لحد التوصيل.</p><div className={tw("favorite-auth-benefits")}><span><CheckCircle size={19}/> مفضلتك تبقى مرتبطة بحسابك</span><span><CheckCircle size={19}/> متابعة حالة طلباتك بسهولة</span><span><CheckCircle size={19}/> الوصول لخدمات الدعم والدردشة عند توفرها</span></div><a className={tw("favorite-auth-primary")} href="/account/?mode=signup">إنشاء حساب ومتابعة</a><a className={tw("favorite-auth-secondary")} href="/account/">عندي حساب — تسجيل الدخول</a><small>تسجيل آمن بالبريد الإلكتروني ورمز تحقق.</small></section></div>}
    </>
  );
}
