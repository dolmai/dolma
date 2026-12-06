import { useMemo } from "react";
import { categories, featuredIds, findProduct } from "../data/catalog";
import { normalizeSearchText } from "../utils/search";
import type { CartItem } from "../types";

type Options = {
  homeSearch: string;
  active: string | null;
  cart: CartItem[];
  search: string;
  currentHash: string;
};

const pageTitle: Record<string, string> = {
  about: "من نحن",
  featured: "الأكثر طلباً",
  delivery: "الطلب والتوصيل",
  faq: "الأسئلة الشائعة",
};

export function useStoreCatalogView({ homeSearch, active, cart, search, currentHash }: Options) {
  const featured = useMemo(
    () => featuredIds.map(findProduct).filter((product): product is NonNullable<ReturnType<typeof findProduct>> => !!product),
    [],
  );
  const category = categories.find(item => item.id === active) || null;
  const homeMatches = useMemo(() => {
    const query = normalizeSearchText(homeSearch);
    return query
      ? categories
          .flatMap(group => group.products.map(product => ({ ...product, categoryLabel: group.label })))
          .filter(product =>
            normalizeSearchText(product.name + " " + (product.detail || "") + " " + product.categoryLabel).includes(query),
          )
          .slice(0, 8)
      : [];
  }, [homeSearch]);
  const totalQty = cart.reduce((total, item) => total + item.quantity, 0);
  const subtotal = cart.reduce(
    (total, item) => total + (findProduct(item.productId)?.price || 0) * item.quantity,
    0,
  );
  const shown = useMemo(() => {
    const query = normalizeSearchText(search);
    return category
      ? category.products.filter(product =>
          !query || normalizeSearchText(product.name + " " + (product.detail || "")).includes(query),
        )
      : [];
  }, [category, search]);
  const utilityPages = ["about", "featured", "delivery", "faq"].includes(currentHash);
  const showHome = !category && !utilityPages;

  return { featured, category, homeMatches, totalQty, subtotal, shown, utilityPages, showHome, pageTitle };
}
