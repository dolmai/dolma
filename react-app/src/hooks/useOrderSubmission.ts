import type { Dispatch, SetStateAction } from "react";
import { ORDERS_API, isPreviewDeployment } from "../config/endpoints";
import { normalizeIraqiPhone } from "../utils/phone";
import { getTurnstileToken } from "../utils/turnstile";
import type { CartItem, CustomerDetails } from "../types";

const STORE_WHATSAPP_PHONE = "9647845004048";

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

    // WhatsApp is opened later through a real user-tapped link on the success screen.

    setLastRemovedCartItem(null);
    setTrackingCode("");
    setNotice("");
    setOrderSending(true);

    try {
      // The isolated preview Worker does not validate Turnstile; avoid making
      // preview checkout depend on a browser challenge that it never consumes.
      // Production continues to require a fresh Cloudflare Turnstile token.
      const turnstileToken = isPreviewDeployment ? "" : await getTurnstileToken("checkout");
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

      // Attach the active customer session so the Orders Worker can persist
      // customer_id. Without this header, authenticated checkouts are stored
      // as guest orders and never appear in the customer's order history.
      let customerToken = "";
      try {
        customerToken = localStorage.getItem("dolma_customer_token")
          || sessionStorage.getItem("dolma_customer_token")
          || "";
      } catch {
        customerToken = "";
      }

      const controller = new AbortController();
      // Keep the timeout active through response-body parsing, not only until
      // the server sends its headers.
      const timeout = window.setTimeout(() => controller.abort(), 20000);
      let response: Response;
      let result: Record<string, unknown>;
      try {
        response = await fetch(ORDERS_API + "/order", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(customerToken ? { Authorization: "Bearer " + customerToken } : {}),
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        const responseText = await response.text();
        try {
          result = responseText ? JSON.parse(responseText) as Record<string, unknown> : {};
        } catch {
          throw new Error("خادم الطلبات رجّع استجابة غير مفهومة (HTTP " + response.status + ").");
        }
      } finally {
        window.clearTimeout(timeout);
      }
      if (response.status === 409) {
        setCart([]);
        setLastRemovedCartItem(null);
        setOrderDuplicate(true);
        setTrackingCode("");
        setOrderSuccess(true);
        setWhatsappUrl("");
        setNotice("هذا الطلب مستلم مسبقاً، ما يحتاج تعيد إرساله.");
        return;
      }

      if (!response.ok || result.ok !== true || !result.orderId) {
        const serverMessage = typeof result.error === "string" ? result.error : "";
        throw new Error(serverMessage || "تعذر تأكيد إرسال الطلب (HTTP " + response.status + "). سلتك محفوظة، حاول مرة ثانية.");
      }

      let message: string;
      if (isPreviewDeployment) {
        // Preview prepares a clearly labelled test draft; it contains no customer data and is never sent automatically.
        message = "🧪 اختبار معاينة لموقع ست البيت\nهذا طلب تجريبي فقط، لا يتم اعتماده أو تجهيزه.\nكود الاختبار: " + String(result.orderId);
      } else {
        message = typeof result.orderMessage === "string" ? result.orderMessage : "";
        if (!message || !message.includes("كود التتبع : " + String(result.orderId))) {
          throw new Error("الخادم ما رجّع تفاصيل الطلب وكود التتبع بصيغة صحيحة. لا تعيد إرسال الطلب قبل مراجعة الإدارة.");
        }
      }
      const url = "https://wa.me/" + STORE_WHATSAPP_PHONE + "?text=" + encodeURIComponent(message);
      setWhatsappUrl(url);
      // Do not redirect with JavaScript after the async request: iOS Safari may not hand
      // a universal link to WhatsApp unless the user taps a real anchor element.
      setOrderDuplicate(false);
      setTrackingCode(isPreviewDeployment ? String(result.orderId) : "");
      setCart([]);
      setLastRemovedCartItem(null);
      setOrderSuccess(true);
    } catch (error) {
      setNotice(
        error instanceof DOMException && error.name === "AbortError"
          ? "انتهت مهلة الاتصال. سلتك محفوظة، حاول مرة ثانية."
          : error instanceof TypeError
            ? "تعذر الاتصال بخادم الطلبات. تحقق من الإنترنت وحاول مرة ثانية."
            : error instanceof Error ? error.message : "تعذر إرسال الطلب.",
      );
    } finally {
      setOrderSending(false);
    }
  };
}
