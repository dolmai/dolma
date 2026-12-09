import { tw } from "../../tailwind";
import type { Dispatch, SetStateAction } from "react";
import { Check, Leaf, Sprout, AlertTriangle } from "lucide-react";
import type { CartItem, CustomerDetails, Product } from "../../types";
import { money } from "../../data/catalog";
import { normalizeIraqiPhone } from "../../utils/phone";

type Props = {
  products: Product[];
  open: boolean;
  setReview: Dispatch<SetStateAction<boolean>>;
  orderSending: boolean;
  orderSuccess: boolean;
  setOrderSuccess: Dispatch<SetStateAction<boolean>>;
  finalConfirmation: boolean;
  setFinalConfirmation: Dispatch<SetStateAction<boolean>>;
  orderDuplicate: boolean;
  setOrderDuplicate: Dispatch<SetStateAction<boolean>>;
  cart: CartItem[];
  customer: CustomerDetails;
  delivery: number;
  subtotal: number;
  isPreviewDeployment: boolean;
  whatsappUrl: string;
  setWhatsappUrl: Dispatch<SetStateAction<string>>;
  onSend: () => void | Promise<void>;
};

export default function OrderReviewModal({
  products,
  open,
  setReview,
  orderSending,
  orderSuccess,
  setOrderSuccess,
  finalConfirmation,
  setFinalConfirmation,
  orderDuplicate,
  setOrderDuplicate,
  cart,
  customer,
  delivery,
  subtotal,
  isPreviewDeployment,
  whatsappUrl,
  setWhatsappUrl,
  onSend,
}: Props) {
  if (!open) return null;
  return (
    <div className={tw("review-overlay open")} id="order-review-overlay" aria-hidden="false" onMouseDown={event=>{if(event.target===event.currentTarget&&!orderSending){setReview(false);setOrderSuccess(false);setFinalConfirmation(false);setOrderDuplicate(false);}}}>
      <section className={tw("review-panel")} role="dialog" aria-modal="true" aria-labelledby="review-title">
       <div className={tw("review-head")}><span className={tw("review-head-mark")} aria-hidden="true"><Sprout size={38} aria-hidden="true"/></span><div><span className={tw("review-kicker")}>دولمة ست البيت</span><h2 id="review-title">مراجعة تفاصيل طلبك</h2><p>راجع التفاصيل ثم أكّد طلبك حتى يوصلنا مباشرةً.</p></div></div>
       <div className={tw("review-body")} style={{display:orderSuccess?"none":undefined}}>
        <div className={tw("order-steps review-progress")} aria-label="مراحل الطلب"><span className={tw("order-step done")}><span className={tw("order-step-number")}><Check size={14} aria-hidden="true"/></span> السلة</span><i className={tw("order-step-line")}/><span className={tw("order-step active")}><span className={tw("order-step-number")}>2</span> المراجعة</span><i className={tw("order-step-line")}/><span className={tw("order-step")}><span className={tw("order-step-number")}>3</span> التأكيد</span></div>
        <p className={tw("review-intro")}>كل التفاصيل قدامك، راجع الكميات والمبالغ بهدوء.</p><div className={tw("review-table-head")}><span>الصنف والكمية</span><span>السعر</span></div>
        <div className={tw("review-lines")} id="review-lines">{cart.map((item,index)=>{const product=products.find(candidate=>candidate.id===item.productId);if(!product)return null;return <div className={tw("review-line")} key={item.productId}><Leaf className={tw("review-line-icon")} size={19} aria-hidden="true"/><span>{index+1}. {product.name} × {item.quantity}</span><strong>{money(product.price*item.quantity)}</strong></div>;})}</div>
        <div className={tw("review-totals")}><div className={tw("review-total-row")}><span>مجموع الأصناف</span><strong id="review-subtotal">{money(subtotal)}</strong></div><div className={tw("review-total-row")}><span>أجور التوصيل</span><strong id="review-delivery">{money(delivery)}</strong></div><div className={tw("review-total-row final")}><span>المجموع النهائي</span><strong id="review-total">{money(subtotal+delivery)}</strong></div></div>
        <div className={tw("review-customer")} id="review-customer">الاسم: {customer.name} · الهاتف: {normalizeIraqiPhone(customer.phone)}<br/>العنوان: {customer.address}<br/>منطقة التوصيل: {delivery===5000?"الأقضية والنواحي — 5,000 دينار":"داخل مركز محافظة الديوانية — 3,000 دينار"}</div>
        {customer.note.trim()&&<div className={tw("review-note")} id="review-note">ملاحظة الزبون: {customer.note.trim()}</div>}
        <div className={tw("review-actions")} id="review-actions" style={{display:finalConfirmation?"none":undefined}}><button type="button" className={tw("review-edit")} onClick={()=>setReview(false)}>رجوع للتعديل</button><button type="button" className={tw("review-confirm")} onClick={()=>setFinalConfirmation(true)}><Check className={tw("order-review-icon")} size={20} aria-hidden="true"/><span>متابعة للتأكيد</span></button></div>
        {finalConfirmation&&<div className={tw("final-order-confirmation")} id="final-order-confirmation"><div className={tw("final-confirmation-mark")} aria-hidden="true"><AlertTriangle size={26} aria-hidden="true"/></div><h3>تأكيد إرسال الطلب</h3><p>{isPreviewDeployment?"هذا طلب تجريبي يُحفظ في قاعدة اختبار منفصلة، ولا يرسل للمطبخ أو تيليگرام. تأكد من الأصناف والكميات والعنوان قبل التجربة.":"بعد تأكيدك، راح يوصل طلبك مباشرةً إلى مطبخ دولمة ست البيت حتى نبدأ بمتابعته وتجهيزه. تأكد أن الأصناف والكميات والعنوان صحيحة."}</p><div className={tw("final-confirmation-actions")}><button type="button" className={tw("final-confirmation-back")} onClick={()=>setFinalConfirmation(false)}>رجوع للمراجعة</button><button type="button" className={tw("final-confirmation-send")} disabled={orderSending} onClick={onSend}>{orderSending?"جاري إرسال الطلب...":"إرسال الطلب الآن"}</button></div></div>}
       </div>
       <div className={tw(orderSuccess ? "review-success show" : "review-success")} id="review-success" aria-live="polite" style={{display:orderSuccess?"block":"none"}}><div className={tw("order-steps review-progress")}><span className={tw("order-step done")}><Check size={14} aria-hidden="true"/> السلة</span><i className={tw("order-step-line")}/><span className={tw("order-step done")}><Check size={14} aria-hidden="true"/> المراجعة</span><i className={tw("order-step-line")}/><span className={tw("order-step active")}>3 تم الاستلام</span></div><div className={tw("review-success-icon")} role="img" aria-label="تم استلام الطلب بنجاح">
          <svg className="checkout-success-mark" viewBox="0 0 64 64" aria-hidden="true">
            <circle className="checkout-success-ring" cx="32" cy="32" r="25" pathLength="100" />
            <path className="checkout-success-tick" d="M19 33.5 27.5 42 45.5 22.5" pathLength="100" />
          </svg>
        </div>
        <span className="checkout-success-kicker">اكتمل إرسال الطلب</span><h3>{orderDuplicate?"هذا الطلب مسجّل من قبل":"تم استلام طلبك بنجاح"}</h3><p>{orderDuplicate?"ما يحتاج تعيد إرساله؛ الطلب السابق قيد المعالجة.":isPreviewDeployment?"تم حفظ الطلب التجريبي في قاعدة الاختبار المنفصلة، وما انرسل للمطبخ.":"تم استلام طلبك بنجاح. إذا تحتاج مساعدة بخصوص طلبك، تواصل ويانه على واتساب."}</p>{!isPreviewDeployment&&!orderDuplicate&&<p className={tw("whatsapp-followup-note")}>وإذا تحتاج تتواصل ويانه، تگدر ترسل تفاصيل الطلب على واتساب.</p>}{whatsappUrl&&!orderDuplicate&&<a id="review-open-whatsapp" href={whatsappUrl} target="_blank" rel="noopener noreferrer">إرسال تفاصيل الطلب على واتساب أيضاً</a>}<button type="button" id="review-success-close" onClick={()=>{setReview(false);setOrderSuccess(false);setFinalConfirmation(false);setOrderDuplicate(false);setWhatsappUrl("");}}>رجوع للموقع</button></div>
      </section>
     </div>
  );
}
