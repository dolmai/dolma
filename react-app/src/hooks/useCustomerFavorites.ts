import { useEffect, useState } from "react";
import { AUTH_API } from "../config/endpoints";

type Options = {
  onRequireAuth: () => void;
  onError: (message: string) => void;
};

export function useCustomerFavorites({ onRequireAuth, onError }: Options) {
  const [favorites, setFavorites] = useState<string[]>([]);

  useEffect(() => {
    try {
      localStorage.removeItem("dolmaFavorites");
    } catch {}
  }, []);

  const toggleFavorite = async (productId: string): Promise<void> => {
    let token = "";
    try {
      token = localStorage.getItem("dolma_customer_token")
        || sessionStorage.getItem("dolma_customer_token")
        || "";
    } catch {}

    if (!token) {
      onRequireAuth();
      return;
    }

    const removing = favorites.includes(productId);
    try {
      const response = await fetch(AUTH_API + "/api/customer/favorites", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({ action: removing ? "remove" : "add", productId }),
        cache: "no-store",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "تعذر تحديث المفضلة بحسابك.");

      setFavorites(current =>
        removing
          ? current.filter(id => id !== productId)
          : current.includes(productId) ? current : [...current, productId],
      );
    } catch (error) {
      onError(error instanceof Error ? error.message : "تعذر تحديث المفضلة.");
    }
  };

  return { favorites, setFavorites, toggleFavorite };
}
