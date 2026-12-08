export type CategoryId = string;
export interface Product { id: string; name: string; detail?: string; categoryLabel?: string; price: number; image?: string; }
export interface Category { id: CategoryId; title: string; label: string; description: string; image?: string; imageAlt: string; ingredients?: string[]; sortOrder?: number; products: Product[]; }
export interface CartItem { productId: string; quantity: number; }
export interface CustomerDetails { name: string; phone: string; address: string; note: string; }
