import { useRef, useState } from "react";
import { AUTH_API } from "../config/endpoints";

type Options = {
  onRequireAuth: () => void;
  onError: (message: string) => void;
};

export function useCustomerFavorites({ onRequireAuth, onError }: Options) {
  const [favorites, setFavorites] = useState<string[]>([]);
  const [pendingFavorites, setPendingFavorites] = useState<string[]>([]);
  const inFlight = useRef(new Set<string>());

  const toggleFavorite = async (productId: string): Promise<void> => {
    if (inFlight.current.has(productId)) return;

    let token = "";
    try {
      token = localStorage.getItem("dolma_customer_token")
        || sessionStorage.getItem("dolma_customer_token")
        || "";
    } catch {
      onError("تعذر الوصول إلى جلسة الحساب. حدّث الصفحة وسجّل دخولك من جديد.");
      return;
    }

    if (!token) {
      onRequireAuth();
      return;
    }

    inFlight.current.add(productId);
    setPendingFavorites(current => current.includes(productId) ? current : [...current, productId]);
    const removing = favorites.includes(productId);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(AUTH_API + "/api/customer/favorites", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({ action: removing ? "remove" : "add", productId }),
        cache: "no-store",
        signal: controller.signal,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(
        typeof data.error === "string" && data.error
          ? data.error
          : "تعذر تحديث المفضلة بحسابك. حاول مرة ثانية.",
      );

      setFavorites(current =>
        removing
          ? current.filter(id => id !== productId)
          : current.includes(productId) ? current : [...current, productId],
      );
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        onError("الخادم تأخر بالرد. ما تغيّرت المفضلة؛ جرّب مرة ثانية بعد قليل.");
      } else {
        onError(error instanceof Error
          ? error.message
          : "تعذر الاتصال بالخادم لتحديث المفضلة.");
      }
    } finally {
      window.clearTimeout(timeoutId);
      inFlight.current.delete(productId);
      setPendingFavorites(current => current.filter(id => id !== productId));
    }
  };

  return { favorites, setFavorites, pendingFavorites, toggleFavorite };
}
