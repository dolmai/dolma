import { useState } from "react";
import type { CartItem, CustomerDetails, Product } from "../../types";
import { WhatsappIcon } from "./WhatsappIcon";
import { money } from "../../data/catalog";
import {
  ArrowRight,
  ClipboardCheck,
  Check,
  ChevronDown,
  CircleAlert,
  Clock3,
  MapPin,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  UserRound,
  Phone,
  MessageSquareText,
  RotateCcw,
  Store,
} from "lucide-react";

type SavedAddress = {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  address: string;
  areaFee: number;
  isDefault: number;
};

type Props = {
  products: Product[];
  cart: CartItem[];
  cartPersistenceAvailable: boolean;
  lastRemovedCartItem: CartItem | null;
  customer: CustomerDetails;
  addresses: SavedAddress[];
  selectedAddressId: string;
  addressLabel: string;
  addressFeedback: string;
  hasCustomerToken: boolean;
  delivery: number;
  subtotal: number;
  onClose: () => void;
  onSetQuantity: (id: string, quantity: number) => void;
  onRemove: (id: string) => void;
  onClearCart: () => void;
  onUndoRemove: () => void;
  onSelectAddress: (id: string) => void;
  onAddressLabelChange: (value: string) => void;
  onSaveAddress: () => void | Promise<void>;
  onCustomerFieldChange: (field: keyof CustomerDetails, value: string) => void;
  onNoteChange: (value: string) => void;
  onDeliveryChange: (value: number) => void;
  onContinue: () => void;
  validationMessage?: string;
};

export default function CartDrawer({
  products,
  cart,
  cartPersistenceAvailable,
  lastRemovedCartItem,
  customer,
  addresses,
  selectedAddressId,
  addressLabel,
  addressFeedback,
  hasCustomerToken,
  delivery,
  subtotal,
  onClose,
  onSetQuantity,
  onRemove,
  onClearCart,
  onUndoRemove,
  onSelectAddress,
  onAddressLabelChange,
  onSaveAddress,
  onCustomerFieldChange,
  onNoteChange,
  onDeliveryChange,
  onContinue,
  validationMessage = "",
}: Props) {
  const [clearConfirmationOpen, setClearConfirmationOpen] = useState(false);
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const total = subtotal + (cart.length ? delivery : 0);

  return (
    <div
      className="checkout-v3 checkout-v3--cart"
      id="cart-overlay"
      dir="rtl"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="checkout-v3__frame" role="dialog" aria-modal="true" aria-labelledby="cart-title">
        <header className="checkout-v3__header">
          <button className="checkout-v3__back" type="button" id="close-cart" onClick={onClose}>
            <ArrowRight size={19} aria-hidden="true" />
            <span>رجوع للموقع</span>
          </button>
          <div className="checkout-v3__brand">
            <span className="checkout-v3__brand-mark"><Store size={18} aria-hidden="true" /></span>
            <span>ست البيت</span>
          </div>
          <div className="checkout-v3__heading">
            <div>
              <span className="checkout-v3__eyebrow">طلبك يبدأ من هنا</span>
              <h1 id="cart-title">سلة الطلبات</h1>
              <p>راجع الأصناف، أضف بيانات التوصيل، وبعدها أكّد طلبك.</p>
            </div>
            <div className="checkout-v3__count" aria-label={itemCount + " قطعة"}>
              <ShoppingBag size={20} aria-hidden="true" />
              <strong>{itemCount}</strong>
            </div>
          </div>
          {cart.length > 0 && (
            <div className="checkout-v3__steps" aria-label="مراحل الطلب">
              <span className="is-done"><b><Check size={13} /></b> المنتجات</span>
              <i />
              <span className="is-active"><b>2</b> السلة</span>
              <i />
              <span><b>3</b> المراجعة</span>
              <i />
              <span><b><WhatsappIcon size={13} /></b> واتساب</span>
            </div>
          )}
        </header>

        <div className="checkout-v3__scroll" id="cart-scroll-area">
          {!cartPersistenceAvailable && (
            <div className="checkout-v3__notice checkout-v3__notice--warning" role="status">
              <CircleAlert size={18} aria-hidden="true" />
              <span>تعذّر حفظ السلة على هذا الجهاز. خلّي الصفحة مفتوحة إلى أن تكمل طلبك.</span>
            </div>
          )}

          <section className="checkout-v3__section" aria-labelledby="checkout-items-title">
            <div className="checkout-v3__section-title">
              <div>
                <span className="checkout-v3__section-kicker">اختياراتك</span>
                <h2 id="checkout-items-title">الأصناف والكميات</h2>
              </div>
              <span className="checkout-v3__section-icon"><Package size={19} aria-hidden="true" /></span>
            </div>

            {cart.length > 0 && (
              <div className="checkout-v3__section-actions">
                <button
                  type="button"
                  className="checkout-v3__clear-cart"
                  id="clear-cart"
                  onClick={() => setClearConfirmationOpen(true)}
                >
                  <Trash2 size={15} aria-hidden="true" />
                  إفراغ السلة
                </button>
              </div>
            )}

            {clearConfirmationOpen && cart.length > 0 && (
              <div className="checkout-v3__clear-confirmation" id="clear-cart-confirmation" role="alert">
                <strong>تأكيد إفراغ السلة؟</strong>
                <p>راح تنحذف كل الأصناف من السلة. بياناتك وعناوينك المحفوظة ما راح تنحذف.</p>
                <div className="checkout-v3__clear-confirmation-actions">
                  <button
                    type="button"
                    className="checkout-v3__clear-confirm"
                    onClick={() => {
                      onClearCart();
                      setClearConfirmationOpen(false);
                    }}
                  >
                    نعم، إفراغ السلة
                  </button>
                  <button
                    type="button"
                    className="checkout-v3__clear-cancel"
                    onClick={() => setClearConfirmationOpen(false)}
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            )}

            {!cart.length ? (
              <div className="checkout-v3__empty">
                <span><ShoppingBag size={28} aria-hidden="true" /></span>
                <strong>سلتك فارغة حالياً</strong>
                <p>ارجع للموقع واختَر الأصناف اللي تحبها، وراح تظهر هنا.</p>
                <button type="button" onClick={onClose}><ArrowRight size={17} /> متابعة التسوق</button>
              </div>
            ) : (
              <div className="checkout-v3__items">
                {cart.map(item => {
                  const product = products.find(candidate => candidate.id === item.productId);
                  if (!product) return null;
                  const grape = item.productId.startsWith("grape-");
                  return (
                    <article className="checkout-v3__item" key={item.productId}>
                      <div className="checkout-v3__item-main">
                        {product.image ? (
                          <img className="checkout-v3__item-image" src={product.image} alt="" loading="lazy" />
                        ) : (
                          <span className="checkout-v3__item-image checkout-v3__item-image--placeholder"><Package size={21} /></span>
                        )}
                        <div className="checkout-v3__item-copy">
                          <h3>{product.name}</h3>
                          <p>{money(product.price)} <span>للوحدة</span></p>
                          <strong>{money(product.price * item.quantity)}</strong>
                        </div>
                      </div>
                      <div className="checkout-v3__item-tools">
                        <div className="checkout-v3__quantity" aria-label="تعديل الكمية">
                          <button type="button" onClick={() => onSetQuantity(item.productId, item.quantity + 1)} aria-label="زيادة الكمية" disabled={item.quantity >= 99}><Plus size={16} /></button>
                          <strong>{item.quantity}</strong>
                          <button type="button" onClick={() => onSetQuantity(item.productId, item.quantity - 1)} aria-label="تقليل الكمية"><Minus size={16} /></button>
                        </div>
                        <button className="checkout-v3__remove" type="button" onClick={() => onRemove(item.productId)} aria-label="حذف الصنف">
                          <Trash2 size={16} />
                          <span>حذف</span>
                        </button>
                        <span className="checkout-v3__quantity-label">{grape ? "بوكسات" : "الكمية"}</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {lastRemovedCartItem && (
              <div className="checkout-v3__undo" id="cart-undo-toast" role="status" aria-live="polite">
                <span>انحذف صنف من السلة</span>
                <button type="button" id="cart-undo-button" onClick={onUndoRemove}><RotateCcw size={15} /> تراجع</button>
              </div>
            )}
          </section>

          <section hidden={!cart.length} className="checkout-v3__section" aria-labelledby="checkout-customer-title">
            <div className="checkout-v3__section-title">
              <div>
                <span className="checkout-v3__section-kicker">حتى نوصلك الطلب</span>
                <h2 id="checkout-customer-title">بيانات التوصيل</h2>
              </div>
              <span className="checkout-v3__section-icon"><Truck size={19} aria-hidden="true" /></span>
            </div>

            {hasCustomerToken && (
              <div className="checkout-v3__saved-address" id="account-address-picker">
                <label htmlFor="account-address-select">اختيار عنوان محفوظ</label>
                <div className="checkout-v3__select-wrap">
                  <select id="account-address-select" value={selectedAddressId} onChange={event => onSelectAddress(event.target.value)}>
                    <option value="">اختَر عنوان التوصيل</option>
                    {addresses.map(address => (
                      <option key={address.id} value={address.id}>
                        {Number(address.isDefault) === 1 ? "الافتراضي — " : ""}{address.label} — {address.address}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={17} aria-hidden="true" />
                </div>
                {!addresses.length && <p id="account-address-empty">ما عندك عنوان محفوظ. املأ بيانات التوصيل أدناه.</p>}
                <div className="checkout-v3__save-address">
                  <input id="account-address-label" value={addressLabel} onChange={event => onAddressLabelChange(event.target.value)} maxLength={30} placeholder="اسم العنوان: البيت، العمل..." aria-label="اسم العنوان المحفوظ" />
                  <button type="button" id="save-current-address" onClick={() => void onSaveAddress()}>حفظ العنوان</button>
                </div>
                <a href="/account/#addresses">إدارة عناويني <ArrowRight size={14} /></a>
                <span id="account-address-feedback" role="status" aria-live="polite">{addressFeedback}</span>
              </div>
            )}

            <div className="checkout-v3__fields">
              <label className="checkout-v3__field">
                <span><UserRound size={16} /> الاسم الكامل</span>
                <input id="customer-name" name="name" type="text" autoComplete="name" placeholder="مثلاً: سيف محمد" required value={customer.name} onChange={event => onCustomerFieldChange("name", event.target.value)} />
              </label>
              <label className="checkout-v3__field">
                <span><Phone size={16} /> رقم الهاتف</span>
                <input id="customer-phone" name="tel" type="tel" inputMode="tel" dir="ltr" autoComplete="tel" placeholder="07xxxxxxxxx" required value={customer.phone} onChange={event => onCustomerFieldChange("phone", event.target.value)} />
              </label>
              <label className="checkout-v3__field checkout-v3__field--wide">
                <span><MapPin size={16} /> العنوان بالتفصيل</span>
                <textarea id="customer-address" name="address" autoComplete="street-address" placeholder="المنطقة، اسم الشارع، أقرب نقطة دالة..." required value={customer.address} onChange={event => onCustomerFieldChange("address", event.target.value)} />
                <small>اكتب أقرب علامة معروفة حتى يوصل الطلب بسهولة.</small>
              </label>
            </div>
          </section>

          <section hidden={!cart.length} className="checkout-v3__section" aria-labelledby="checkout-note-title">
            <div className="checkout-v3__section-title">
              <div>
                <span className="checkout-v3__section-kicker">اختياري</span>
                <h2 id="checkout-note-title">ملاحظة للمطبخ</h2>
              </div>
              <span className="checkout-v3__section-icon"><MessageSquareText size={19} aria-hidden="true" /></span>
            </div>
            <textarea className="checkout-v3__note" id="customer-note" name="note" maxLength={500} placeholder="مثلاً: بدون بصل، أو الاتصال قبل التوصيل..." value={customer.note} onChange={event => onNoteChange(event.target.value)} />
            <small className="checkout-v3__hint">أي تفصيل يخص طلبك اكتبه هنا.</small>
          </section>

          <section hidden={!cart.length} className="checkout-v3__section" aria-labelledby="checkout-area-title">
            <div className="checkout-v3__section-title">
              <div>
                <span className="checkout-v3__section-kicker">محافظة الديوانية</span>
                <h2 id="checkout-area-title">منطقة التوصيل</h2>
              </div>
              <span className="checkout-v3__section-icon"><MapPin size={19} aria-hidden="true" /></span>
            </div>
            <div className="checkout-v3__select-wrap">
              <select id="delivery-area" value={delivery} onChange={event => onDeliveryChange(Number(event.target.value) === 5000 ? 5000 : 3000)}>
                <option value={3000}>داخل مركز محافظة الديوانية — 3,000 دينار</option>
                <option value={5000}>الأقضية والنواحي — 5,000 دينار</option>
              </select>
              <ChevronDown size={17} aria-hidden="true" />
            </div>
            <div className="checkout-v3__delivery-note"><Clock3 size={15} /> التوصيل متاح داخل محافظة الديوانية فقط.</div>
          </section>

          <section hidden={!cart.length} className="checkout-v3__section checkout-v3__summary" aria-label="ملخص الحساب">
            <div className="checkout-v3__section-title">
              <div><span className="checkout-v3__section-kicker">الحساب النهائي</span><h2>ملخص الطلب</h2></div>
              <span className="checkout-v3__section-icon"><Check size={19} /></span>
            </div>
            <div className="checkout-v3__summary-row"><span>مجموع الأصناف</span><strong id="cart-subtotal">{money(subtotal)}</strong></div>
            <div className="checkout-v3__summary-row"><span>أجور التوصيل</span><strong id="cart-delivery">{money(delivery)}</strong></div>
            <div className="checkout-v3__summary-row checkout-v3__summary-row--total"><span>المجموع النهائي</span><strong id="cart-total">{money(total)}</strong></div>
          </section>
        </div>

        {cart.length > 0 && (
          <footer className="checkout-v3__footer">
            {validationMessage && <div className="checkout-v3__validation" role="alert" aria-live="assertive"><CircleAlert size={17} /><span>{validationMessage}</span></div>}
            <div className="checkout-v3__footer-total">
              <span>المجموع النهائي</span>
              <strong>{money(total)}</strong>
            </div>
            <button type="button" className="checkout-v3__primary" id="send-order-whatsapp" onClick={onContinue}>
              <ClipboardCheck size={19} aria-hidden="true" />
              <span>مراجعة الطلب</span>
            </button>
            <p className="checkout-v3__guest-note">{hasCustomerToken ? "بياناتك محفوظة ضمن حسابك." : "اطلب كضيف بدون إنشاء حساب أو تسجيل دخول."}</p>
          </footer>
        )}
      </section>
    </div>
  );
}
