import { AUTH_API } from "../../config/endpoints";

export type Address = {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  areaFee: number;
  address: string;
  isDefault: number | boolean;
};
export type AddressDraft = { label: string; recipientName: string; phone: string; areaFee: number; address: string; isDefault: boolean };
export type Customer = { name?: string; email?: string; gender?: string };
export type Preferences = {
  acidity: string;
  spice: string;
  avoidIngredients: string;
  preparationNotes: string;
};
export type CustomerOrder = {
  id: string | number;
  status: string;
  items?: string[];
  total: number;
  deliveryFee?: number;
  createdAt?: string;
};
export type Bundle = {
  customer: Customer;
  addresses: Address[];
  favorites: { productId: string }[];
  preferences: Preferences;
};
export type AccountSaveResponse = {
  customer?: Customer;
  email?: string;
  preferences?: Preferences;
  id?: string;
};

const API = AUTH_API;
export const defaults: Preferences = {
  acidity: "normal",
  spice: "normal",
  avoidIngredients: "",
  preparationNotes: "",
};

export const names: Record<string, string> = {
  "dolma-0": "نفر دولمة", "dolma-1": "كيلو دولمة", "dolma-2": "جدر صغير",
  "dolma-3": "جدر وسط", "dolma-4": "جدر كبير",
  "lahanah-0": "نفر لهانة", "lahanah-1": "كيلو لهانة", "lahanah-2": "جدر صغير لهانة",
  "lahanah-3": "جدر وسط لهانة", "lahanah-4": "جدر كبير لهانة",
  "grape-0": "بوكس 10 حبات", "grape-1": "بوكس 15 حبة", "grape-2": "بوكس 20 حبة",
  "grape-3": "بوكس 30 حبة", "grape-4": "بوكس 40 حبة", "grape-5": "بوكس 55 حبة",
  "grape-6": "بوكس 100 حبة",
  "pastries-0": "فطائر الدجاج", "pastries-1": "فطائر الجبن", "pastries-2": "لحم بعجين",
  "pastries-3": "ميني بيتزا", "pastries-4": "فطائر نوتيلا",
  "basbousa-0": "بسبوسة بالقشطة", "basbousa-1": "طبق بسبوسة",
  "cakes-0": "طبق كيك مقطع", "cakes-1": "ميني كيك بركاني", "cakes-2": "كيكة الدسباسيتو",
  "cakes-3": "كيك شاي", "cakes-4": "كيك اللوتس", "cakes-5": "كيك بالنوتيلا",
};

export async function api(path: string, data: Record<string, unknown> = {}, token = "") {
  const response = await fetch(API + path, {
    method: "POST",
    headers: { "content-type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({ error: "تعذر قراءة رد الخادم." }));
  if (!response.ok) throw new Error(result.error || "تعذر تنفيذ العملية.");
  return result;
}

export function readToken(): string {
  try {
    return localStorage.getItem("dolma_customer_token")
      || sessionStorage.getItem("dolma_customer_token") || "";
  } catch {
    return "";
  }
}

export function saveToken(token: string): void {
  try {
    localStorage.setItem("dolma_customer_token", token);
    try { sessionStorage.removeItem("dolma_customer_token"); } catch {}
    return;
  } catch {}
  try { sessionStorage.setItem("dolma_customer_token", token); } catch {}
}

export function clearToken(): void {
  try {
    localStorage.removeItem("dolma_customer_token");
    localStorage.removeItem("dolma_customer");
  } catch {}
  try { sessionStorage.removeItem("dolma_customer_token"); } catch {}
}

const ACCOUNT_PANELS = [
  "overview", "profile", "favorites", "orders", "history", "support", "faq",
] as const;

export function normalizePanel(value: string): string {
  // A fresh account visit must open the overview so the personalized greeting is visible.
  if (!value || value === "overview") return "overview";
  if (value === "addresses" || value === "settings" || value === "preferences" || value === "security") return "profile";
  return ACCOUNT_PANELS.includes(value as typeof ACCOUNT_PANELS[number]) ? value : "orders";
}
