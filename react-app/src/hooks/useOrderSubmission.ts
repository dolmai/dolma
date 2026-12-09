import type { Dispatch, SetStateAction } from "react";
import { ORDERS_API, isPreviewDeployment } from "../config/endpoints";
import { money } from "../data/catalog";
import { normalizeIraqiPhone } from "../utils/phone";
import { getTurnstileToken } from "../utils/turnstile";
import type { CartItem, CustomerDetails, Product } from "../types";

const STORE_WHATSAPP_PHONE = "9647880029517";

type Options = {
  orderSending: boolean;
  cart: CartItem[];
  customer: CustomerDetails;
  delivery: number;
  subtotal: number;
  products: Product[];
  setOrderSending: Dispatch<SetStateAction<boolean>>;
  setCart: Dispatch<SetStateAction<CartItem[]>>;
  setLastRemovedCartItem: Dispatch<SetStateAction<CartItem | null>>;
  setOrderDuplicate: Dispatch<SetStateAction<boolean>>;
  setOrderSuccess: Dispatch<SetStateAction<boolean>>;
  setWhatsappUrl: Dispatch<SetStateAction<string>>;
  setTrackingToken: Dispatch<SetStateAction<string>>;
  setCustomerLink: Dispatch<SetStateAction<string>>;
  setOrderId: Dispatch<SetStateAction<string>>;
  setNotice: Dispatch<SetStateAction<string>>;
};

export function useOrderSubmission({
  orderSending,
  cart,
  customer,
  delivery,
  subtotal,
  products,
  setOrderSending,
  setCart,
  setLastRemovedCartItem,
  setOrderDuplicate,
  setOrderSuccess,
  setWhatsappUrl,
  setTrackingToken,
  setCustomerLink,
  setOrderId,
  setNotice,
}: Options) {
  return async function sendOrder(): Promise<void> {
    if (orderSending) return;

    setLastRemovedCartItem(null);
    setTrackingToken("");
    setCustomerLink("");
    setOrderId("");
    setOrderSending(true);

    try {
      const turnstileToken = await getTurnstileToken("checkout");
      const payload = {
        turnstileToken,
        customer: {
          name: customer.name.trim(),
          phone: normalizeIraqiPhone(customer.phone),
          address: customer.address.trim(),
        },
        deliveryFee: delivery,
        area: delivery === 5000
          ? "الأقضية والنواحي — 5,000 دينار"
          : "داخل مركز محافظة الديوانية — 3,000 دينار",
        note: customer.note.trim(),
        items: cart.map(item => ({ id: item.productId, qty: item.quantity })),
      };

      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 15000);
      let response: Response;
      try {
        response = await fetch(ORDERS_API + "/order", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
      } finally {
        window.clearTimeout(timeout);
      }

      const result = await response.json().catch(() => ({}));
      if (response.status === 409) {
        setCart([]);
        setLastRemovedCartItem(null);
        setOrderDuplicate(true);
        setOrderSuccess(true);
        setWhatsappUrl("");
        setNotice("هذا الطلب مستلم مسبقاً، ما يحتاج تعيد إرساله.");
        return;
      }

      if (!response.ok || result.ok !== true || !result.orderId || (!isPreviewDeployment && !/^[A-Za-z0-9_-]{43}$/.test(String(result.trackingToken || "")))) {
        throw new Error(result.error || "تعذر تأكيد إرسال الطلب. سلتك محفوظة، حاول مرة ثانية.");
      }

      setOrderId(String(result.orderId));
      setTrackingToken(typeof result.trackingToken === "string" ? result.trackingToken : "");
      setCustomerLink(typeof result.customerLink === "string" ? result.customerLink : "");

      const message = [
        "*طلب جديد إلى دولمة ست البيت*",
        "━━━━━━━━━━━━━━━━━━━━",
        "",
        "*معلومات الزبون:*",
        `الاسم: ${customer.name}`,
        `رقم الهاتف: ${payload.customer.phone}`,
        `العنوان: ${customer.address}`,
        `منطقة التوصيل: ${payload.area}`,
        ...(customer.note ? [`ملاحظة الزبون: ${customer.note}`] : []),
        "━━━━━━━━━━━━━━━━━━━━",
        "",
        "*تفاصيل الطلب:*",
        ...cart.map((item, index) => {
          const product = products.find(candidate => candidate.id === item.productId);
          if (!product) return `${index + 1}. صنف غير متاح × ${item.quantity}`;
          return `${index + 1}. ${product.name} × ${item.quantity} = ${money(product.price * item.quantity)}`;
        }),
        "",
        `*مجموع الأصناف: ${money(subtotal)}*`,
        `أجور التوصيل: ${money(delivery)}`,
        `*المجموع النهائي: ${money(subtotal + delivery)}*`,
        "━━━━━━━━━━━━━━━━━━━━",
        `رقم الطلب: ${result.orderId}`,
        "يرجى تأكيد استلام الطلب.",
      ].join("\n");

      if (isPreviewDeployment) {
        setWhatsappUrl("");
      } else {
        setWhatsappUrl(
          "https://api.whatsapp.com/send?phone=" + STORE_WHATSAPP_PHONE + "&text=" + encodeURIComponent(message),
        );
      }

      setOrderDuplicate(false);
      setCart([]);
      setLastRemovedCartItem(null);
      setOrderSuccess(true);
    } catch (error) {
      setNotice(
        error instanceof DOMException && error.name === "AbortError"
          ? "انتهت مهلة الاتصال. سلتك محفوظة، حاول مرة ثانية."
          : error instanceof Error ? error.message : "تعذر إرسال الطلب.",
      );
    } finally {
      setOrderSending(false);
    }
  };
}
