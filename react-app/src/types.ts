export type CategoryId = "dolma" | "lahanah" | "grape" | "pastries" | "cakes" | "basbousa";
export interface Product { id: string; name: string; detail?: string; categoryLabel?: string; price: number; image?: string; }
export interface Category { id: CategoryId; title: string; label: string; description: string; image: string; imageAlt: string; ingredients?: string[]; products: Product[]; }
export interface CartItem { productId: string; quantity: number; }
export interface CustomerDetails { name: string; phone: string; address: string; note: string; }

export interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  address: string;
  areaFee: number;
  isDefault: number;
}
