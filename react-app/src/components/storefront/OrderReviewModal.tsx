import type { Dispatch, SetStateAction } from "react";
import {
  ArrowRight,
  AlertTriangle,
  Check,
  CheckCircle2,
  LoaderCircle,
  MapPin,
  MessageCircle,
  PackageCheck,
  Phone,
  ShieldCheck,
  Send,
  Sprout,
  Truck,
  UserRound,
} from "lucide-react";
import type { CartItem, CustomerDetails, Product } from "../../types";
import { money } from "../../data/catalog";
import { WhatsappIcon } from "./WhatsappIcon";
import { normalizeIraqiPhone } from "../../utils/phone";

type Props = {
  products: Product[];
  open: boolean;
  setReview: Dispatch<SetStateAction<boolean>>;
  onBackToCart: () => void;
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
  orderId: string;
  customerLink: string;
  setOrderId: Dispatch<SetStateAction<string>>;
  setCustomerLink: Dispatch<SetStateAction<string>>;
  setWhatsappUrl: Dispatch<SetStateAction<string>>;
  onSend: () => void | Promise<void>;
};

export default function OrderReviewModal({
  products,
  open,
  setReview,
  onBackToCart,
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
  orderId,
  customerLink,
  setOrderId,
  setCustomerLink,
  setWhatsappUrl,
  onSend,
}: Props) {
  if (!open) return null;

  const total = subtotal + delivery;
  const closeSuccess = () => {
    setReview(false);
    setOrderSuccess(false);
    setFinalConfirmation(false);
    setOrderDuplicate(false);
    setOrderId("");
    setCustomerLink("");
    setWhatsappUrl("");
  };

  return (
    <div
      className="checkout-v3 checkout-v3--review"
      id="order-review-overlay"
      dir="rtl"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !orderSending) {
          if (orderSuccess) closeSuccess();
          else onBackToCart();
        }
      }}
    >
      <section className="checkout-v3__frame checkout-v3__frame--review" role="dialog" aria-modal="true" aria-labelledby="review-title">
        <header className="checkout-v3__header checkout-v3__header--review">
          <button className="checkout-v3__back" type="button" onClick={orderSuccess ? closeSuccess : onBackToCart} disabled={orderSending}>
            <ArrowRight size={19} aria-hidden="true" />
            <span>{orderSuccess ? "رجوع للموقع" : "رجوع للسلة"}</span>
          </button>
          <div className="checkout-v3__brand">
            <span className="checkout-v3__brand-mark"><StoreMark /></span>
            <span>ست البيت</span>
          </div>
          <div className="checkout-v3__heading">
            <div>
              <span className="checkout-v3__eyebrow">{orderSuccess ? "اكتملت الخطوة الأخيرة" : "تأكد قبل الإرسال"}</span>
              <h1 id="review-title">{orderSuccess ? "تم استلام طلبك" : "مراجعة الطلب"}</h1>
              <p>{orderSuccess ? "وصلتنا تفاصيل طلبك بنجاح." : "هذه تفاصيل طلبك كاملة. راجعها قبل التأكيد."}</p>
            </div>
            <span className="checkout-v3__count"><PackageCheck size={21} /></span>
          </div>
          {(!orderSuccess || (!isPreviewDeployment && !orderDuplicate && Boolean(whatsappUrl))) && (
            <div className="checkout-v3__steps" aria-label="مراحل الطلب">
              <span className="is-done"><b><Check size={13} /></b> المنتجات</span>
              <i />
              <span className="is-done"><b><Check size={13} /></b> السلة</span>
              <i />
              {orderSuccess ? (
                <>
                  <span className="is-done"><b><Check size={13} /></b> المراجعة</span>
                  <i />
                  <span className="is-active"><b><WhatsappIcon size={13} /></b> واتساب</span>
                </>
              ) : (
                <>
                  <span className="is-active"><b>3</b> المراجعة</span>
                  <i />
                  <span><b>4</b> واتساب</span>
                </>
              )}
            </div>
          )}
        </header>

        {orderSuccess ? (
          <div className="checkout-v3__success-scroll">
            <div className="checkout-v3__success">
              <div className="checkout-v3__success-mark" role="img" aria-label="تم استلام الطلب بنجاح">
                <Check className="checkout-v3__success-check" size={46} strokeWidth={4} aria-hidden="true" />
              </div>
              <span className="checkout-v3__success-label">اكتمل إرسال الطلب</span>
              <h2>{orderDuplicate ? "هذا الطلب مسجّل من قبل" : "تم استلام طلبك بنجاح"}</h2>
              <p>{orderDuplicate ? "ما يحتاج تعيد إرساله؛ الطلب السابق قيد المعالجة." : isPreviewDeployment ? "تم حفظ الطلب التجريبي في قاعدة الاختبار المنفصلة، وما انرسل للمطبخ." : "تم استلام طلبك. راح نتابعه ونباشر بتجهيزه حسب تفاصيل التوصيل."}</p>
              {orderId && !orderDuplicate && (
                <div className="checkout-v3__success-order">
                  <span>رقم طلبك</span>
                  <strong dir="ltr">{orderId}</strong>
                  <small>{isPreviewDeployment ? "هذا رقم طلب تجريبي محفوظ بقاعدة المعاينة فقط." : "احتفظ بهذا الرمز؛ تحتاجه لمتابعة الطلب."}</small>
                </div>
              )}
              {!isPreviewDeployment && !orderDuplicate && customerLink && (
                <a className="checkout-v3__success-tracking" id="review-open-customer-bot" href={customerLink} target="_blank" rel="noopener noreferrer">
                  <Send size={17} /> فتح بوت الزبائن برمز الطلب
                </a>
              )}
              {!isPreviewDeployment && !orderDuplicate && !customerLink && orderId && (
                <div className="checkout-v3__success-contact">افتح بوت الزبائن وأرسل له رمز الطلب الظاهر أعلاه.</div>
              )}
              {!isPreviewDeployment && !orderDuplicate && (
                <div className="checkout-v3__success-contact"><WhatsappIcon size={17} /> تگدر ترسل تفاصيل الطلب يدوياً عبر واتساب.</div>
              )}
              {whatsappUrl && !orderDuplicate && (
                <>
                  <a className="checkout-v3__success-whatsapp" id="review-open-whatsapp" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                    <WhatsappIcon size={17} /> فتح واتساب برسالة الطلب
                  </a>
                  <small className="checkout-v3__success-manual-note">الرسالة جاهزة؛ لازم تضغط إرسال داخل واتساب بنفسك.</small>
                </>
              )}
              <button type="button" className="checkout-v3__primary checkout-v3__success-home" id="review-success-close" onClick={closeSuccess}>
                <ArrowRight size={18} /> رجوع للموقع
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="checkout-v3__scroll checkout-v3__scroll--review">
              <div className="checkout-v3__review-intro">
                <ShieldCheck size={19} aria-hidden="true" />
                <span>تأكد من الأصناف والكميات والعنوان قبل إرسال الطلب.</span>
              </div>

              <section className="checkout-v3__section">
                <div className="checkout-v3__section-title">
                  <div><span className="checkout-v3__section-kicker">تفاصيل السلة</span><h2>الأصناف المطلوبة</h2></div>
                  <span className="checkout-v3__section-icon"><PackageCheck size={19} /></span>
                </div>
                <div className="checkout-v3__review-items" id="review-lines">
                  {cart.map((item,index) => {
                    const product = products.find(candidate => candidate.id === item.productId);
                    if (!product) return null;
                    return (
                      <article className="checkout-v3__review-item" key={item.productId}>
                        <div className="checkout-v3__review-item-name"><span>{index + 1}</span><strong>{product.name}</strong><small>× {item.quantity}</small></div>
                        <strong className="checkout-v3__review-item-price">{money(product.price * item.quantity)}</strong>
                      </article>
                    );
                  })}
                </div>
              </section>

              <section className="checkout-v3__section checkout-v3__summary">
                <div className="checkout-v3__section-title">
                  <div><span className="checkout-v3__section-kicker">المبالغ</span><h2>ملخص الحساب</h2></div>
                  <span className="checkout-v3__section-icon"><CheckCircle2 size={19} /></span>
                </div>
                <div className="checkout-v3__summary-row"><span>مجموع الأصناف</span><strong id="review-subtotal">{money(subtotal)}</strong></div>
                <div className="checkout-v3__summary-row"><span>أجور التوصيل</span><strong id="review-delivery">{money(delivery)}</strong></div>
                <div className="checkout-v3__summary-row checkout-v3__summary-row--total"><span>المجموع النهائي</span><strong id="review-total">{money(total)}</strong></div>
              </section>

              <section className="checkout-v3__section">
                <div className="checkout-v3__section-title">
                  <div><span className="checkout-v3__section-kicker">معلومات الاستلام</span><h2>بيانات التوصيل</h2></div>
                  <span className="checkout-v3__section-icon"><Truck size={19} /></span>
                </div>
                <div className="checkout-v3__review-details" id="review-customer">
                  <p><UserRound size={16} /><span>الاسم</span><strong>{customer.name}</strong></p>
                  <p><Phone size={16} /><span>الهاتف</span><strong className="checkout-v3__phone-value" dir="ltr">{normalizeIraqiPhone(customer.phone)}</strong></p>
                  <p><MapPin size={16} /><span>العنوان</span><strong>{customer.address}</strong></p>
                  <p><Truck size={16} /><span>منطقة التوصيل</span><strong>{delivery === 5000 ? "الأقضية والنواحي — 5,000 دينار" : "داخل مركز محافظة الديوانية — 3,000 دينار"}</strong></p>
                </div>
                {customer.note.trim() && (
                  <div className="checkout-v3__review-note" id="review-note"><MessageCircle size={16} /><span><b>ملاحظة للمطبخ:</b> {customer.note.trim()}</span></div>
                )}
              </section>

              {finalConfirmation && (
                <section className="checkout-v3__final-check" id="final-order-confirmation">
                  <span className="checkout-v3__final-check-icon"><AlertTriangle size={21} /></span>
                  <div>
                    <h2>تأكيد إرسال الطلب</h2>
                    <p>{isPreviewDeployment ? "هذا طلب تجريبي يُحفظ في قاعدة اختبار منفصلة، ولا يرسل للمطبخ أو تيليگرام. تأكد من الأصناف والكميات والعنوان قبل التجربة." : "بعد تأكيدك، راح يوصل طلبك مباشرةً إلى مطبخ دولمة ست البيت حتى نبدأ بمتابعته وتجهيزه. تأكد أن الأصناف والكميات والعنوان صحيحة."}</p>
                  </div>
                </section>
              )}
            </div>

            <footer className="checkout-v3__footer checkout-v3__footer--review">
              <div className="checkout-v3__footer-total">
                <span>المبلغ المطلوب</span>
                <strong>{money(total)}</strong>
              </div>
              {!finalConfirmation ? (
                <div className="checkout-v3__footer-actions">
                  <button type="button" className="checkout-v3__secondary" id="review-edit" onClick={onBackToCart}><ArrowRight size={17} /> تعديل الطلب</button>
                  <button type="button" className="checkout-v3__primary" id="review-confirm" onClick={() => setFinalConfirmation(true)}><Check size={18} /> متابعة للتأكيد</button>
                </div>
              ) : (
                <div className="checkout-v3__footer-actions">
                  <button type="button" className="checkout-v3__secondary" onClick={() => setFinalConfirmation(false)}>رجوع للمراجعة</button>
                  <button type="button" className="checkout-v3__primary" id="final-confirmation-send" disabled={orderSending} onClick={onSend}>
                    {orderSending ? <><LoaderCircle className="checkout-v3__spinner" size={18} /> جاري إرسال الطلب</> : <><CheckCircle2 size={18} /> تأكيد وإرسال الطلب</>}
                  </button>
                </div>
              )}
              <p className="checkout-v3__footer-note"><ShieldCheck size={14} /> {isPreviewDeployment ? "بيئة اختبار منفصلة — لن يصل الطلب إلى المطبخ." : "راجع بياناتك قبل التأكيد النهائي."}</p>
            </footer>
          </>
        )}
      </section>
    </div>
  );
}

function StoreMark() {
  return <Sprout size={18} aria-hidden="true" />;
}
