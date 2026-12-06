import { useEffect, type Dispatch, type SetStateAction } from "react";
import { AUTH_API } from "../config/endpoints";
import { sanitizeCart } from "../utils/cart";
import type { CartItem, CustomerDetails, SavedAddress } from "../types";

type Options = {
  cartOpen: boolean;
  noteTouched: boolean;
  customer: CustomerDetails;
  delivery: number;
  setCart: Dispatch<SetStateAction<CartItem[]>>;
  setDelivery: Dispatch<SetStateAction<number>>;
  setCustomer: Dispatch<SetStateAction<CustomerDetails>>;
  setAddresses: Dispatch<SetStateAction<SavedAddress[]>>;
  setSelectedAddressId: Dispatch<SetStateAction<string>>;
  setFavorites: Dispatch<SetStateAction<string[]>>;
};

export function useCustomerAccountSync({
  cartOpen,
  noteTouched,
  customer,
  delivery,
  setCart,
  setDelivery,
  setCustomer,
  setAddresses,
  setSelectedAddressId,
  setFavorites,
}: Options) {
  useEffect(() => {
    try {
      localStorage.setItem("dolmaDeliveryArea", String(delivery));
    } catch {}
  }, [delivery]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === "dolmaCart") {
        try {
          setCart(sanitizeCart(JSON.parse(event.newValue || "[]")));
        } catch {
          setCart([]);
        }
      } else if (event.key === "dolmaCustomerDetails") {
        try {
          const value = JSON.parse(event.newValue || "{}");
          if (value && typeof value === "object") {
            setCustomer({
              name: typeof value.name === "string" ? value.name : "",
              phone: typeof value.phone === "string" ? value.phone : "",
              address: typeof value.address === "string" ? value.address : "",
              note: typeof value.note === "string" ? value.note : "",
            });
          }
        } catch {
          setCustomer({ name: "", phone: "", address: "", note: "" });
        }
      } else if (event.key === "dolmaDeliveryArea") {
        setDelivery(event.newValue === "5000" ? 5000 : 3000);
      } else if (event.key === "dolmaFavorites") {
        return;
      } else if (event.key === "dolma_customer_token") {
        const token = event.newValue || "";
        if (!token) {
          setAddresses([]);
          setSelectedAddressId("");
          setFavorites([]);
          return;
        }

        fetch(AUTH_API + "/api/customer/account", {
          method: "POST",
          headers: { "content-type": "application/json", Authorization: "Bearer " + token },
          body: "{}",
          cache: "no-store",
        })
          .then(async response => {
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "تعذر تحديث بيانات الحساب");
            const list = Array.isArray(data.addresses) ? data.addresses as SavedAddress[] : [];
            setAddresses(list);
            setFavorites(
              Array.isArray(data.favorites)
                ? data.favorites.map((item: { productId: string }) => item.productId)
                : [],
            );
            const defaultAddress = list.find(item => Number(item.isDefault) === 1) || list[0];
            if (defaultAddress) {
              setSelectedAddressId(defaultAddress.id);
              setCustomer(current => ({
                ...current,
                name: current.name || defaultAddress.recipientName,
                phone: current.phone || defaultAddress.phone,
                address: current.address || defaultAddress.address,
              }));
            }
          })
          .catch(() => {
            setAddresses([]);
            setSelectedAddressId("");
          });
      }
    };

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    let token = "";
    try {
      token = localStorage.getItem("dolma_customer_token")
        || sessionStorage.getItem("dolma_customer_token")
        || "";
    } catch {}

    if (!token) {
      setAddresses([]);
      setSelectedAddressId("");
      return;
    }

    fetch(AUTH_API + "/api/customer/account", {
      method: "POST",
      headers: { "content-type": "application/json", Authorization: "Bearer " + token },
      body: "{}",
      cache: "no-store",
    })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "تعذر تحميل بيانات الحساب");

        const list = Array.isArray(data.addresses) ? data.addresses as SavedAddress[] : [];
        setAddresses(list);
        if (Array.isArray(data.favorites) && data.favorites.length) {
          setFavorites(current => [
            ...new Set([...current, ...data.favorites.map((item: { productId: string }) => item.productId)]),
          ]);
        }

        const defaultAddress = list.find(item => Number(item.isDefault) === 1) || list[0];
        if (defaultAddress) {
          setSelectedAddressId(defaultAddress.id);
          setCustomer(current => ({
            ...current,
            name: current.name || defaultAddress.recipientName,
            phone: current.phone || defaultAddress.phone,
            address: current.address || defaultAddress.address,
          }));
          if (!customer.address) setDelivery(defaultAddress.areaFee === 5000 ? 5000 : 3000);
        } else {
          setSelectedAddressId("");
        }

        const preferences = data.preferences || {};
        const notes = [
          preferences.acidity && preferences.acidity !== "normal"
            ? ({ light: "حموضة خفيفة", extra: "حموضة أعلى" } as Record<string, string>)[preferences.acidity] || ""
            : "",
          preferences.spice && preferences.spice !== "normal"
            ? ({ mild: "بهارات خفيفة", hot: "بهارات حارة" } as Record<string, string>)[preferences.spice] || ""
            : "",
          preferences.avoidIngredients ? "مكونات لا أفضلها: " + preferences.avoidIngredients : "",
          preferences.preparationNotes || "",
        ].filter(Boolean);

        if (notes.length && !noteTouched) {
          setCustomer(current => current.note.trim() ? current : { ...current, note: notes.join(" | ") });
        }
      })
      .catch(() => {
        setAddresses([]);
        setSelectedAddressId("");
      });
  }, [cartOpen, noteTouched]);
}
