export type StoreRoute = "home" | "cart" | "checkout-review" | "about" | "featured" | "delivery" | "faq" | string;

const utilityRoutes = new Set(["about", "featured", "delivery", "faq"]);

export function readStoreRoute(locationLike: Pick<Location, "pathname" | "hash">): StoreRoute {
  const pathname = locationLike.pathname.replace(/\\/+$/, "") || "/";
  const pathname = locationLike.pathname.replace(/\/+$/, "") || "/";
  if (pathname === "/checkout/review") return "checkout-review";

  const categoryMatch = pathname.match(/^\/category\/([^/]+)$/);
  if (categoryMatch) {
    try { return decodeURIComponent(categoryMatch[1]); }
    catch { return categoryMatch[1]; }
  }

  const utilityMatch = pathname.match(/^\/([^/]+)$/);
  if (utilityMatch && utilityRoutes.has(utilityMatch[1])) return utilityMatch[1];

  const legacyHash = locationLike.hash.replace(/^#/, "");
  return legacyHash && legacyHash !== "home" ? legacyHash : "home";
}

export function storeRoutePath(route: StoreRoute): string {
  if (route === "home") return "/";
  if (route === "cart") return "/cart/";
  if (route === "checkout-review") return "/checkout/review/";
  if (utilityRoutes.has(route)) return `/${route}/`;
  return `/category/${encodeURIComponent(route)}/`;
}
