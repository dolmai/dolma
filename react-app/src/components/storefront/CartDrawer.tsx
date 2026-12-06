import type { CartItem, CustomerDetails } from "../../types";
import { findProduct, money } from "../../data/catalog";
import { ArrowLeftIcon, MinusIcon, PlusIcon, SmileySadIcon, XIcon } from "@phosphor-icons/react";
import { MapPinIconPlaceholder, PhoneIconPlaceholder, UserIconPlaceholder } from "./StorefrontPrimitives";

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
  onUndoRemove: () => void;
  onSelectAddress: (id: string) => void;
  onAddressLabelChange: (value: string) => void;
  onSaveAddress: () => void | Promise<void>;
  onCustomerFieldChange: (field: keyof CustomerDetails, value: string) => void;
  onNoteChange: (value: string) => void;
  onDeliveryChange: (value: number) => void;
  onContinue: () => void;
};

export default function CartDrawer({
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
  onUndoRemove,
  onSelectAddress,
  onAddressLabelChange,
  onSaveAddress,
  onCustomerFieldChange,
  onNoteChange,
  onDeliveryChange,
  onContinue,
}: Props) {
  return (
    <div className="cart-overlay open" id="cart-overlay" aria-hidden="false" onMouseDown={event => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="cart-panel cart-panel-redesign" role="dialog" aria-modal="true" aria-labelledby="cart-title">
        <header className="cart-head">
          <div className="cart-head-copy">
            <span className="cart-eyebrow">دولمة ست البيت</span>
            <h2 id="cart-title">سلة الطلبات</h2>
            <p>راجع اختياراتك قبل إرسال الطلب</p>
          </div>
          <button className="cart-close" type="button" id="close-cart" onClick={onClose} aria-label="إغلاق السلة">
            <XIcon size={21} aria-hidden="true" weight="regular" />
          </button>
        </header>
        <div className="order-steps cart-progress" aria-label="مراحل الطلب">
          <span className="order-step active"><span className="order-step-number">1</span> السلة</span>
          <i className="order-step-line" />
          <span className="order-step"><span className="order-step-number">2</span> المراجعة</span>
          <i className="order-step-line" />
          <span className="order-step"><span className="order-step-number">3</span> واتساب</span>
        </div>
        <div className="cart-scroll-area">
          {!cartPersistenceAvailable && <p id="cart-storage-status" className="cart-storage-status" role="status">تنبيه: تعذّر حفظ السلة على هذا الجهاز. خلي الصفحة مفتوحة إلى أن تكمل طلبك.</p>}
          <section className="cart-section cart-items-section" aria-labelledby="cart-items-heading">
            <div className="cart-section-heading">
              <div><span className="cart-section-kicker">اختياراتك</span><h3 id="cart-items-heading">الأصناف والكميات</h3></div>
              <span className="cart-section-mark">01</span>
            </div>
            <div id="cart-items">
              {!cart.length ? (
                <div className="cart-empty">
                  <SmileySadIcon className="empty-cart-icon empty-sad-icon" size={52} role="img" aria-label="السلة فارغة" weight="regular" />
                  <strong className="empty-cart-title">أنت لم تطلب شيئاً بعد!</strong>
                  <span className="empty-cart-message">تصفّح الأقسام وأضف الأصناف اللي تحبها إلى السلة.</span>
                </div>
              ) : cart.map(item => {
                const product = findProduct(item.productId);
                if (!product) return null;
                const grape = item.productId.startsWith("grape-");
                return (
                  <div className="cart-line" key={item.productId}>
                    <div>
                      <div className="cart-line-name">{product.name}</div>
                      <div className="cart-line-price">{money(product.price)} للصنف</div>
                      <div className="cart-line-unit">{grape ? "عدد البوكسات" : "الكمية"}: {item.quantity}</div>
                    </div>
                    <div className="cart-controls">
                      <button type="button" data-cart-action="plus" onClick={() => onSetQuantity(item.productId, item.quantity + 1)} aria-label={grape ? "زيادة عدد البوكسات" : "زيادة الكمية"} disabled={item.quantity >= 99}>
                        <PlusIcon size={16} aria-hidden="true" weight="regular" />
                      </button>
                      <strong aria-label={grape ? "عدد البوكسات" : "الكمية"}>{item.quantity}</strong>
                      <button type="button" data-cart-action="minus" onClick={() => onSetQuantity(item.productId, item.quantity - 1)} aria-label={grape ? "تقليل عدد البوكسات" : "تقليل الكمية"}>
                        <MinusIcon size={16} aria-hidden="true" weight="regular" />
                      </button>
                      <button type="button" className="remove-item" data-cart-action="remove" onClick={() => onRemove(item.productId)} aria-label="حذف الصنف">حذف</button>
                    </div>
                    <strong>{money(product.price * item.quantity)}</strong>
                  </div>
                );
              })}
            </div>
            {lastRemovedCartItem && (
              <div className="cart-undo-toast" id="cart-undo-toast" role="status" aria-live="polite">
                <span>تم حذف الصنف من السلة</span>
                <button type="button" id="cart-undo-button" onClick={onUndoRemove}>تراجع</button>
              </div>
            )}
          </section>
          <section hidden={!cart.length} className="cart-section customer-fields" aria-labelledby="customer-fields-heading">
            <div className="cart-section-heading">
              <div><span className="cart-section-kicker">حتى نوصلك الطلب</span><h3 id="customer-fields-heading">معلومات الزبون</h3></div>
              <span className="cart-section-mark">02</span>
            </div>
            {hasCustomerToken && (
              <div className="account-address-picker" id="account-address-picker">
                <label htmlFor="account-address-select">العنوان المحفوظ من حسابك</label>
                <select id="account-address-select" value={selectedAddressId} onChange={event => onSelectAddress(event.target.value)}>
                  <option value="">اختَر عنوان التوصيل</option>
                  {addresses.map(address => (
                    <option key={address.id} value={address.id}>
                      {Number(address.isDefault) === 1 ? "الافتراضي — " : ""}{address.label} — {address.address}
                    </option>
                  ))}
                </select>
                {!addresses.length && <p id="account-address-empty">ما عندك عنوان محفوظ بعد. املأ بيانات التوصيل أدناه واحفظها بحسابك.</p>}
                <div className="account-address-save-row">
                  <input id="account-address-label" value={addressLabel} onChange={event => onAddressLabelChange(event.target.value)} maxLength={30} placeholder="اسم العنوان: البيت، العمل..." aria-label="اسم العنوان المحفوظ" />
                  <button type="button" id="save-current-address" onClick={() => void onSaveAddress()}>حفظ بيانات التوصيل بحسابي</button>
                </div>
                <a href="/account/#addresses">إدارة عناويني <ArrowLeftIcon className="inline-interface-icon" size={13} aria-hidden="true" weight="regular" /></a>
                <span id="account-address-feedback" role="status" aria-live="polite">{addressFeedback}</span>
              </div>
            )}
            <div className="customer-field">
              <label htmlFor="customer-name">الاسم الكامل</label>
              <div className="field-control"><UserIconPlaceholder /><input id="customer-name" name="name" type="text" autoComplete="name" placeholder="اكتب اسمك الكامل" required value={customer.name} onChange={event => onCustomerFieldChange("name", event.target.value)} /></div>
            </div>
            <div className="customer-field">
              <label htmlFor="customer-phone">رقم الهاتف</label>
              <div className="field-control"><PhoneIconPlaceholder /><input id="customer-phone" name="tel" type="tel" inputMode="tel" dir="ltr" autoComplete="tel" placeholder="07xxxxxxxxx" required value={customer.phone} onChange={event => onCustomerFieldChange("phone", event.target.value)} /></div>
            </div>
            <div className="customer-field">
              <label htmlFor="customer-address">العنوان مع أقرب نقطة دالة</label>
              <div className="field-control"><MapPinIconPlaceholder /><textarea id="customer-address" name="address" autoComplete="street-address" placeholder="المنطقة، الشارع، وأقرب نقطة دالة" required value={customer.address} onChange={event => onCustomerFieldChange("address", event.target.value)} /></div>
            </div>
            <p className="field-note">اكتب أقرب علامة معروفة حتى يوصل الطلب بسهولة.</p>
          </section>
          <section hidden={!cart.length} className="cart-section order-note-field" aria-labelledby="customer-note-heading">
            <div className="cart-section-heading">
              <div><span className="cart-section-kicker">اختياري</span><h3 id="customer-note-heading">ملاحظة على الطلب</h3></div>
              <span className="cart-section-mark">03</span>
            </div>
            <div className="field-control note-control">
              <textarea id="customer-note" name="note" maxLength={500} placeholder="مثلاً: بدون بصل، أو الاتصال قبل التوصيل..." value={customer.note} onChange={event => onNoteChange(event.target.value)} />
            </div>
            <p className="field-note">أي توجيه أو تفصيل يخص طلبك اكتبه هنا، ويوصلنا مع الطلب.</p>
          </section>
          <section hidden={!cart.length} className="cart-section delivery-choice" aria-labelledby="delivery-area-heading">
            <div className="cart-section-heading">
              <div><span className="cart-section-kicker">محافظة الديوانية فقط</span><h3 id="delivery-area-heading">منطقة التوصيل</h3></div>
              <span className="cart-section-mark">04</span>
            </div>
            <select id="delivery-area" value={delivery} onChange={event => onDeliveryChange(Number(event.target.value) === 5000 ? 5000 : 3000)}>
              <option value={3000}>داخل مركز محافظة الديوانية — 3,000 دينار</option>
              <option value={5000}>الأقضية والنواحي — 5,000 دينار</option>
            </select>
          </section>
          <section hidden={!cart.length} className="cart-summary" aria-label="ملخص الحساب">
            <div className="cart-section-heading">
              <div><span className="cart-section-kicker">تفاصيل الحساب</span><h3>ملخص الطلب</h3></div>
              <span className="cart-section-mark">05</span>
            </div>
            <div className="cart-summary-row"><span>مجموع الأصناف</span><strong id="cart-subtotal">{money(subtotal)}</strong></div>
            <div className="cart-summary-row"><span>أجور التوصيل</span><strong id="cart-delivery">{money(delivery)}</strong></div>
            <div className="cart-summary-row total"><span>المجموع النهائي</span><strong id="cart-total">{money(subtotal + (cart.length ? delivery : 0))}</strong></div>
          </section>
          <p hidden={!cart.length} className="cart-hint">الطلب والتوصيل حصراً داخل محافظة الديوانية.</p>
        </div>
        <footer className="cart-footer">
          <p>{hasCustomerToken ? "كل التفاصيل صحيحة؟ انتقل لمراجعة طلبك" : "خطوة أخيرة: سجّل دخولك حتى نربط الطلب بحسابك وتكدر تتابع حالته."}</p>
          <button hidden={!cart.length} type="button" className="send-order-btn" id="send-order-whatsapp" onClick={onContinue}>
            <span>{hasCustomerToken ? "مراجعة الطلب" : "تسجيل الدخول والمتابعة"}</span>
          </button>
        </footer>
      </section>
    </div>
  );
}
