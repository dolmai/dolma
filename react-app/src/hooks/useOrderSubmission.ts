import type { Dispatch, SetStateAction } from "react";
import { ORDERS_API, isPreviewDeployment } from "../config/endpoints";
import { normalizeIraqiPhone } from "../utils/phone";
import { getTurnstileToken } from "../utils/turnstile";
import type { CartItem, CustomerDetails } from "../types";

const STORE_WHATSAPP_PHONE = "9647880029517";

type Options = {
  orderSending: boolean;
  cart: CartItem[];
  customer: CustomerDetails;
  delivery: number;
  setOrderSending: Dispatch<SetStateAction<boolean>>;
  setCart: Dispatch<SetStateAction<CartItem[]>>;
  setLastRemovedCartItem: Dispatch<SetStateAction<CartItem | null>>;
  setOrderDuplicate: Dispatch<SetStateAction<boolean>>;
  setOrderSuccess: Dispatch<SetStateAction<boolean>>;
  setTrackingCode: Dispatch<SetStateAction<string>>;
  setWhatsappUrl: Dispatch<SetStateAction<string>>;
  setNotice: Dispatch<SetStateAction<string>>;
};

export function useOrderSubmission({
  orderSending,
  cart,
  customer,
  delivery,
  setOrderSending,
  setCart,
  setLastRemovedCartItem,
  setOrderDuplicate,
  setOrderSuccess,
  setTrackingCode,
  setWhatsappUrl,
  setNotice,
}: Options) {
  return async function sendOrder(): Promise<void> {
    if (orderSending) return;

    // iOS Safari can leave an asynchronously redirected blank popup stranded.
    // Preview uses same-tab navigation after the test order is saved; production keeps its existing popup handoff.
    const whatsappWindow = isPreviewDeployment ? null : window.open("about:blank", "_blank");
    if (!isPreviewDeployment && !whatsappWindow) {
      setNotice("تعذر فتح واتساب. اسمح بفتح النوافذ المنبثقة ثم حاول مرة ثانية؛ لم يتم إرسال الطلب.");
      return;
    }
    if (whatsappWindow) whatsappWindow.opener = null;

    setLastRemovedCartItem(null);
    setTrackingCode("");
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
        setTrackingCode("");
        setOrderSuccess(true);
        setWhatsappUrl("");
        whatsappWindow?.close();
        setNotice("هذا الطلب مستلم مسبقاً، ما يحتاج تعيد إرساله.");
        return;
      }

      if (!response.ok || result.ok !== true || !result.orderId) {
        throw new Error(result.error || "تعذر تأكيد إرسال الطلب. سلتك محفوظة، حاول مرة ثانية.");
      }

      let message: string;
      if (isPreviewDeployment) {
        // Preview opens only a clearly labelled test draft; it contains no customer data and is never sent automatically.
        message = "🧪 اختبار معاينة لموقع ست البيت\\nهذا طلب تجريبي فقط، لا يتم اعتماده أو تجهيزه.\\nكود الاختبار: " + String(result.orderId);
      } else {
        message = typeof result.orderMessage === "string" ? result.orderMessage : "";
        if (!message || !message.includes("كود التتبع : " + String(result.orderId))) {
          throw new Error("الخادم ما رجّع تفاصيل الطلب وكود التتبع بصيغة صحيحة. لا تعيد إرسال الطلب قبل مراجعة الإدارة.");
        }
      }
      const url = "https://wa.me/" + STORE_WHATSAPP_PHONE + "?text=" + encodeURIComponent(message);
      setWhatsappUrl(url);
      if (isPreviewDeployment) {
        // Navigate the current Safari tab so iOS can hand off directly to the WhatsApp app.
        window.location.assign(url);
        return;
      }
      whatsappWindow?.location.replace(url);

      setOrderDuplicate(false);
      setTrackingCode(isPreviewDeployment ? String(result.orderId) : "");
      setCart([]);
      setLastRemovedCartItem(null);
      setOrderSuccess(true);
    } catch (error) {
      whatsappWindow?.close();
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
