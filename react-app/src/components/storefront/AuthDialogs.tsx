import { tw } from "../../tailwind";
import { CheckCircleIcon, HeartIcon, UserIcon, XIcon } from "@phosphor-icons/react";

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
      {checkoutOpen&&<div className={tw("favorite-auth-backdrop")} onMouseDown={event=>{if(event.target===event.currentTarget)onCloseCheckout();}}><section className={tw("favorite-auth-dialog checkout-auth-dialog")} role="dialog" aria-modal="true" aria-labelledby="checkout-auth-title"><button type="button" className={tw("favorite-auth-close")} onClick={()=>onCloseCheckout()} aria-label="إغلاق"><XIcon size={21} weight="regular"/></button><span className={tw("favorite-auth-mark")}><UserIcon size={30} weight="regular"/></span><span className={tw("favorite-auth-kicker")}>حسابك مع دولمة ست البيت</span><h2 id="checkout-auth-title">خلّ طلبك مرتبط بحسابك</h2><p>أنشئ حساب أو سجّل دخولك حتى نثبت طلبك باسمك، وتكدر تتابع حالة التجهيز والتوصيل من مكان واحد. ومن نطلق الدردشة، راح تكون متاحة من حسابك همين.</p><div className={tw("favorite-auth-benefits")}><span><CheckCircleIcon size={19} weight="regular"/> متابعة حالة الطلب خطوة بخطوة</span><span><CheckCircleIcon size={19} weight="regular"/> حفظ بياناتك وعناوين التوصيل</span><span><CheckCircleIcon size={19} weight="regular"/> قناة الدردشة مع المتجر مستقبلاً</span></div><a className={tw("favorite-auth-primary")} href="/account/?mode=signup&returnTo=checkout">إنشاء حساب ومتابعة الطلب</a><a className={tw("favorite-auth-secondary")} href="/account/?returnTo=checkout">عندي حساب — تسجيل الدخول</a><small>ما راح تنحذف سلتك؛ تبقى محفوظة وترجع تكمل بعد تسجيل الدخول.</small></section></div>}{favoritesOpen&&<div className={tw("favorite-auth-backdrop")} onMouseDown={event=>{if(event.target===event.currentTarget)onCloseFavorites();}}><section className={tw("favorite-auth-dialog")} role="dialog" aria-modal="true" aria-labelledby="favorite-auth-title"><button type="button" className={tw("favorite-auth-close")} onClick={()=>onCloseFavorites()} aria-label="إغلاق"><XIcon size={21} weight="regular"/></button><span className={tw("favorite-auth-mark")}><HeartIcon size={30} weight="regular"/></span><span className={tw("favorite-auth-kicker")}>مزايا حسابك</span><h2 id="favorite-auth-title">خلّي اختياراتك محفوظة إلك</h2><p>أنشئ حسابك حتى تحفظ أصنافك المفضلة وترجعلها بأي وقت، وتتابع طلباتك وحالة كل طلب من الاستلام لحد التوصيل.</p><div className={tw("favorite-auth-benefits")}><span><CheckCircleIcon size={19} weight="regular"/> مفضلتك تبقى مرتبطة بحسابك</span><span><CheckCircleIcon size={19} weight="regular"/> متابعة حالة طلباتك بسهولة</span><span><CheckCircleIcon size={19} weight="regular"/> الوصول لخدمات الدعم والدردشة عند توفرها</span></div><a className={tw("favorite-auth-primary")} href="/account/?mode=signup">إنشاء حساب ومتابعة</a><a className={tw("favorite-auth-secondary")} href="/account/">عندي حساب — تسجيل الدخول</a><small>تسجيل آمن بالبريد الإلكتروني ورمز تحقق.</small></section></div>}
    </>
  );
}
