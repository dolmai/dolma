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
  Sprout,
  Truck,
  UserRound,
} from "lucide-react";
import type { CartItem, CustomerDetails, Product } from "../../types";
import { money } from "../../data/catalog";
import { normalizeIraqiPhone } from "../../utils/phone";

type Props = {
  products: Product[];
  open: boolean;
  isClosing?: boolean;
  onExitComplete?: () => void;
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
  trackingCode: string;
  whatsappUrl: string;
  submissionError: string;
  setWhatsappUrl: Dispatch<SetStateAction<string>>;
  onSend: () => void | Promise<void>;
};

export default function OrderReviewModal({
  products,
  open,
  isClosing = false,
  onExitComplete,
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
  trackingCode,
  whatsappUrl,
  submissionError,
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
    setWhatsappUrl("");
  };

  return (
    <div
      className={`checkout-v3 checkout-v3--review${isClosing ? " is-closing" : ""}`}
      onAnimationEnd={event => { if (event.target === event.currentTarget && event.animationName === "dolmaDialogOverlayOut") onExitComplete?.(); }}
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
          {!orderSuccess && (
            <div className="checkout-v3__steps">
              <span className="is-done"><b><Check size={13} /></b> السلة</span>
              <i />
              <span className="is-active"><b>2</b> المراجعة</span>
              <i />
              <span><b>3</b> التأكيد</span>
            </div>
          )}
        </header>

        {orderSuccess ? (
          <div className="checkout-v3__success-scroll">
            <div className="checkout-v3__success">
              <div className="checkout-v3__success-mark" role="img" aria-label="تم حفظ الطلب بنجاح">
                <Check className="checkout-v3__success-check" size={46} strokeWidth={4} aria-hidden="true" />
              </div>
              <span className="checkout-v3__success-label">تم حفظ الطلب</span>
              <h2>{orderDuplicate ? "هذا الطلب مسجّل من قبل" : "تم حفظ طلبك بنجاح"}</h2>
              <p>{orderDuplicate ? "ما يحتاج تعيد إرساله؛ الطلب السابق قيد المعالجة." : isPreviewDeployment ? "تم حفظ الطلب التجريبي في قاعدة الاختبار المنفصلة، وما انرسل للمطبخ." : "تم حفظ طلبك. اضغط الزر أدناه حتى تفتح واتساب وترسل تفاصيل الطلب للإدارة."}</p>
              {isPreviewDeployment && !orderDuplicate && /^\d{6}$/.test(trackingCode) && (
                <div className="checkout-v3__success-contact" role="status">
                  <PackageCheck size={18} />
                  <span>كود تتبع طلبك: <b dir="ltr">{trackingCode}</b>. احتفظ بيه واربطه بحسابك من صفحة «حسابي».</span>
                </div>
              )}
              {!isPreviewDeployment && !orderDuplicate && (
                <div className="checkout-v3__success-contact"><MessageCircle size={17} /> الطلب محفوظ. اضغط الرابط أدناه حتى توصل تفاصيله للإدارة.</div>
              )}
              {!orderDuplicate && whatsappUrl && (
                <div className="checkout-v3__whatsapp-actions">
                  <a
                    className="checkout-v3__success-whatsapp"
                    href={toWhatsAppAppUrl(whatsappUrl)}
                  >
                    <MessageCircle size={18} />
                    {isPreviewDeployment ? "فتح تطبيق واتساب — رسالة اختبار" : "فتح تطبيق واتساب"}
                  </a>
                  <a className="checkout-v3__whatsapp-fallback" href={whatsappUrl}>
                    إذا ما فتح التطبيق، افتح واتساب عبر المتصفح
                  </a>
                </div>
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
                <>
                  {submissionError && !orderSending && (
                    <div className="checkout-v3__validation" role="alert" aria-live="assertive">
                      <AlertTriangle size={17} aria-hidden="true" />
                      <span>{submissionError}</span>
                    </div>
                  )}
                  <div className="checkout-v3__footer-actions">
                  <button type="button" className="checkout-v3__secondary" onClick={() => setFinalConfirmation(false)}>رجوع للمراجعة</button>
                  <button type="button" className="checkout-v3__primary" id="final-confirmation-send" disabled={orderSending} onClick={onSend}>
                    {orderSending ? <><LoaderCircle className="checkout-v3__spinner" size={18} /> {isPreviewDeployment ? "جاري حفظ الطلب التجريبي" : "جاري إرسال الطلب للإدارة"}</> : <><WhatsAppMark /> إرسال واتساب</>}
                  </button>
                  </div>
                </>
              )}
              <p className="checkout-v3__footer-note"><ShieldCheck size={14} /> {isPreviewDeployment ? "بيئة اختبار منفصلة — لن يصل الطلب إلى المطبخ." : "راجع بياناتك قبل التأكيد النهائي."}</p>
            </footer>
          </>
        )}
      </section>
    </div>
  );
}

function WhatsAppMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M20.52 3.48A11.82 11.82 0 0 0 12.08 0C5.53 0 .2 5.33.2 11.88c0 2.1.55 4.15 1.6 5.96L.1 24l6.32-1.66a11.9 11.9 0 0 0 5.66 1.44h.01c6.55 0 11.88-5.33 11.88-11.88 0-3.17-1.23-6.15-3.45-8.42ZM12.09 21.76a9.9 9.9 0 0 1-5.04-1.38l-.36-.21-3.75.98 1-3.65-.24-.38a9.86 9.86 0 0 1-1.52-5.24c0-5.46 4.45-9.91 9.92-9.91 2.65 0 5.14 1.03 7.01 2.91a9.85 9.85 0 0 1 2.9 7.01c0 5.47-4.45 9.92-9.92 9.92Zm5.44-7.43c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.47-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.49s1.07 2.89 1.22 3.09c.15.2 2.1 3.2 5.08 4.49.71.31 1.27.5 1.7.64.71.23 1.36.2 1.87.12.57-.08 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.13-.27-.2-.57-.35Z"/>
    </svg>
  );
}

function StoreMark() {
  return <Sprout size={18} aria-hidden="true" />;
}


function toWhatsAppAppUrl(whatsappUrl: string): string {
  try {
    const source = new URL(whatsappUrl);
    const phone = source.pathname.replace(/^\/+/, "");
    const text = source.searchParams.get("text") || "";
    return "whatsapp://send?phone=" + encodeURIComponent(phone) + "&text=" + encodeURIComponent(text);
  } catch {
    return "";
  }
}
