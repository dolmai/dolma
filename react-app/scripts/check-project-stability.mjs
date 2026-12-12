import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

const [
  productCard,
  productList,
  storefrontPrimitives,
  categorySection,
  types,
  styles,
  app,
  adminUi,
  adminApi,
  ordersWorker,
  productionOrdersWorker,
  productionCatalogSeed,
  categoryMigration,
  productImageMigration,
  tailwindUtilitiesSource,
  ordersWrangler,
  adminReadme,
  routeHelper,
  cartDrawer,
  orderReview,
] = await Promise.all([
  read("../src/components/storefront/ProductCard.tsx"),
  read("../src/components/storefront/CategoryProductList.tsx"),
  read("../src/components/storefront/StorefrontPrimitives.tsx"),
  read("../src/components/storefront/CategorySection.tsx"),
  read("../src/types.ts"),
  read("../src/styles.css"),
  read("../src/App.tsx"),
  read("../../admin-preview/src/live.tsx"),
  read("../../admin-preview/functions/api/[[path]].ts"),
  read("../../workers/dolma-orders-react-preview/worker.js"),
  read("../../workers/dolma-orders-production/worker.js"),
  read("../../production-migrations/catalog/0002_catalog_seed.sql"),
  read("../../workers/dolma-orders-react-preview/migrations/0001_categories.sql"),
  read("../../workers/dolma-orders-react-preview/migrations/0002_products_image_url.sql"),
  read("../src/tailwind.ts"),
  read("../../workers/dolma-orders-react-preview/wrangler.toml"),
  read("../../admin-preview/README.md"),
  read("../src/utils/store-routing.ts"),
  read("../src/components/storefront/CartDrawer.tsx"),
  read("../src/components/storefront/OrderReviewModal.tsx"),
]);

// Store navigation must use stable paths, and checkout must be a page rather than a modal.
assert.ok(routeHelper.includes('pathname === "/cart"') && routeHelper.includes('pathname === "/checkout/review"'), "Cart and review routes must be explicitly resolvable");
assert.ok(routeHelper.includes('"/category/" + encodeURIComponent(route) + "/"'), "Category pages must have stable shareable URLs");
assert.ok(app.includes('addEventListener("popstate",sync)'), "Browser back/forward navigation must synchronize route state");
assert.ok(app.includes('onOpenCart={()=>navigateStore("cart")}'), "Cart navigation must open the real cart route");
assert.ok(cartDrawer.includes('checkout-v3--page') && !cartDrawer.includes('aria-modal="true"'), "Cart must render as a normal page, not a modal dialog");
assert.ok(orderReview.includes('checkout-v3--page') && !orderReview.includes('aria-modal="true"'), "Order review must render as a normal page, not a modal dialog");
assert.ok(styles.includes("#root .checkout-v3--page") && styles.includes("position: relative !important;"), "Routed checkout must not use fixed modal positioning");

// Native HTML state selectors must stay in plain CSS, not escaped Tailwind arbitrary selectors.
const tailwindMapText = tailwindUtilitiesSource.slice(tailwindUtilitiesSource.indexOf("= {") + 2, tailwindUtilitiesSource.indexOf("};\n\nexport function")).trim() + "}";
const tailwindUtilities = JSON.parse(tailwindMapText);
const unsafeStateSelectors = Object.values(tailwindUtilities).flat().filter((value) => value.includes("\\[hidden\\]") || value.includes("#site-footer_&\\[open\\]"));
assert.deepEqual(unsafeStateSelectors, [], "Hidden and footer-open attribute selectors must not be emitted by the Tailwind utility map");
assert.ok(styles.includes("#root [hidden] {") && styles.includes("display: none !important;"), "Native hidden attributes must remain hidden even when component display utilities exist");

// One component owns the product card for every category and every product source.
assert.equal((productCard.match(/<article\b/g) || []).length, 1, "ProductCard must render one shared card template");
assert.match(productCard, /className="store-product-card"/, "ProductCard must use the shared horizontal card class");
assert.doesNotMatch(productCard, /const horizontal|if\s*\(horizontal\)|dolma-horizontal-card|dolma-layout-card/, "Category-specific legacy layout switches must stay removed");
for (const selector of [
  "store-product-card__media",
  "store-product-card__image",
  "store-product-card__name",
  "store-product-card__info",
  "store-product-card__price",
  "store-product-card__favorite",
  "store-product-card__action",
]) {
  assert.ok(productCard.includes(selector), "Shared product card is missing " + selector);
}
assert.ok(productCard.includes("onClick={toggle}") && productCard.includes("onClick={add}"), "Favorite and cart actions must remain interactive");
assert.ok(productList.includes("<Card") && productList.includes("products.map"), "Every category product must use the shared ProductCard");
assert.ok(storefrontPrimitives.includes('ProductCard as Card'), "Storefront primitive must expose the shared ProductCard");
assert.ok(types.includes("image?: string") && types.includes("price: number"), "Product contract must include image and price");

// The product image and name are on the right; the price and actions are on the left.
assert.ok(styles.includes("#root #subpage #items > .store-product-card"), "The shared card styles must be scoped to the storefront product list");
assert.ok(styles.includes("grid-template-columns: minmax(0, .94fr) minmax(0, 1.06fr)"), "The two-column horizontal product layout is missing");
assert.match(styles, /\.store-product-card__media[\s\S]{0,500}grid-column:\s*2/, "Product image must stay in the right-hand column");
assert.match(styles, /\.store-product-card__info[\s\S]{0,500}grid-column:\s*1/, "Price and actions must stay in the left-hand column");
assert.match(styles, /\.store-product-card__image[\s\S]{0,500}object-fit:\s*contain/, "Transparent product images must not be cropped");
assert.match(styles, /\.store-product-card__name[\s\S]{0,900}border-radius:\s*0\s+0\s+50%/, "The curved pearlescent product-name strip must remain");
assert.ok(styles.includes("@media (max-width: 420px)") || styles.includes("@media(max-width:420px)"), "A compact mobile card layout is required");

// Category ordering uses the database sort order when the catalog comes from the API.
assert.ok(categorySection.includes("hasDatabaseOrder") && categorySection.includes("sortOrder"), "Categories must render in the stored database order");
assert.ok(categorySection.includes("ordered.map((category)"), "All returned active categories must use the same category tile renderer");

// Preview storefront and admin must share the same catalog records, not duplicate local category/product data.
assert.ok(!app.includes("if(!isPreviewDeployment)return;"), "Production storefront must load the shared D1 catalog after the approved cutover");
assert.ok(app.includes('fetch(ORDERS_API+"/catalog"'), "Storefront must read the shared catalog endpoint in preview and production");
assert.ok(app.includes("row.image_url||original?.image"), "Product-specific ImageKit URL must take precedence in the storefront");
assert.ok(adminUi.includes("api<{categories:CategoryRecord[]}>('/api/categories')"), "Admin must load categories from its shared D1 API");
assert.ok(adminUi.includes("api<{products:Product[]}>('/api/products')"), "Admin must load products from its shared D1 API");
assert.ok(adminUi.includes("رابط صورة المنتج (ImageKit)"), "Admin product editor must expose an ImageKit image URL field");
assert.ok(adminUi.includes("رابط صورة القسم من ImageKit"), "Admin category editor must expose an ImageKit image URL field");

assert.ok(adminApi.includes('if (path === "/api/categories" && method === "POST")'), "Admin category creation endpoint is missing");
assert.ok(adminApi.includes('if (path === "/api/products" && method === "POST")'), "Admin product creation endpoint is missing");
assert.ok(adminApi.includes("p.price,p.image_url"), "Admin product reads must return the saved image URL");
assert.ok(adminApi.includes("image_url,active,sort_order,updated_at"), "Admin product inserts must persist the image URL");
assert.ok(adminApi.includes("image_url=?,active=?"), "Admin product updates must persist image changes");
assert.ok(adminApi.includes("isAllowedImageKitUrl"), "ImageKit URLs must be validated server-side");

assert.ok(ordersWorker.includes("FROM categories WHERE active=1"), "Storefront Worker must read categories from D1");
assert.ok(ordersWorker.includes("p.price,p.image_url,p.sort_order"), "Storefront Worker must read the product price and image from D1");
assert.ok(ordersWorker.includes("INNER JOIN categories c ON c.id=p.category"), "Products must be filtered through the same active category records");
assert.ok(ordersWorker.includes("WHERE p.product_id=? AND p.active=1 AND c.active=1"), "Order pricing must validate active products and categories from D1");
assert.ok(!ordersWorker.includes("PRODUCT_CATEGORY_SQL"), "The preview Worker must not retain a hardcoded category allowlist");
assert.ok(productionOrdersWorker.includes('url.pathname === "/catalog"'), "Production Orders Worker must expose the shared D1 catalog");
assert.ok(productionOrdersWorker.includes("INNER JOIN categories c ON c.id=p.category"), "Production order validation must use the active D1 category");
assert.ok(productionOrdersWorker.includes('"Access-Control-Allow-Headers": "Content-Type, Authorization, Accept"'), "Production checkout CORS must allow Authorization");
assert.ok(productionOrdersWorker.includes('"Access-Control-Allow-Methods": "GET, POST, OPTIONS"'), "Production catalog and checkout CORS methods must be declared");
assert.ok(productionCatalogSeed.includes("('grape-5','بوكس 55 حبة'") && productionCatalogSeed.includes(",25000,1,155,"), "The confirmed 55-piece grape box must remain a distinct active catalog product");

const seededCategoryIds = [...categoryMigration.matchAll(/^\s*\('([a-z0-9-]+)'/gm)].map((match) => match[1]);
assert.deepEqual(seededCategoryIds, ["dolma", "lahanah", "grape", "pastries", "cakes", "basbousa"], "Preview database seed must contain only the six approved categories in order");
assert.ok(!categoryMigration.includes("مشروبات") && !categoryMigration.includes("'drinks'"), "Experimental drinks must never enter the approved category seed");
assert.match(productImageMigration, /ALTER TABLE products ADD COLUMN image_url TEXT NOT NULL DEFAULT ''/, "Product image migration must add a backward-compatible default");

assert.ok(ordersWrangler.includes('database_id = "c69f50ec-0e98-4cf4-93a8-07a9b4ae4092"'), "Preview Worker must remain bound to the preview D1 database");
assert.ok(ordersWrangler.includes('PREVIEW_ONLY = "true"'), "Preview Worker must retain its explicit isolation guard");
assert.ok(ordersWrangler.includes('AUTH_API = "https://dolma-customer-auth-preview.bblaock.workers.dev"'), "Preview orders Worker must target preview auth, not the dev or production auth Worker");
assert.ok(adminReadme.includes("Production deployments: disabled"), "Admin preview production deployments must remain disabled");
assert.ok(adminReadme.includes("Do not bind") && adminReadme.includes("dolma-orders"), "Admin preview must remain isolated from production data");

console.log("Project stability checks passed: shared horizontal product cards, admin/store catalog contract, ImageKit product images, D1 ordering/pricing, approved category seed, and preview isolation.");
