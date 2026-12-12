import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const legacy = JSON.parse(await read("./fixtures/legacy-baseline.json"));
const [
  reactHome, reactEntry, reactShellStyles, reactCatalogStyles, reactCheckoutStyles, reactAssistantStyles, reactStore, reactInbox, reactAccount, googleSignInButton, accountUtils, categorySection, accountOrderCard, accountIcon, faqSection,
  assistant, catalog, cartUtils, orderSubmission, authWorker, serviceWorker, previewOrdersWorker, productionOrdersWorker, qwenWorker, apiConfig,
] = await Promise.all([
  read("../index.html"), read("../src/main.tsx"), read("../src/styles.css"), read("../src/tailwind.ts"), read("../src/components/storefront/CartDrawer.tsx"), read("../src/Assistant.tsx"),
  read("../src/App.tsx"), read("../src/InboxApp.tsx"), read("../src/AccountApp.tsx"), read("../src/components/account/GoogleSignInButton.tsx"), read("../src/components/account/accountUtils.ts"), read("../src/components/storefront/CategorySection.tsx"), read("../src/components/account/AccountOrderCard.tsx"), read("../src/components/account/AccountIcon.tsx"), read("../src/components/storefront/FaqSection.tsx"),
  read("../src/Assistant.tsx"), read("../src/data/catalog.ts"), read("../src/utils/cart.ts"), read("../src/hooks/useOrderSubmission.ts"), read("../../workers/dolma-auth-production/worker.js"),
  read("../public/sw.js"), read("../../workers/dolma-orders-react-preview/worker.js"),
  read("../../workers/dolma-orders-production/worker.js"), read("../../workers/dolma-customer-ai-qwen-dev/worker.js"), read("../src/config/endpoints.ts"),
]);
const legacyProducts = legacy.products;

const reactProducts = [...catalog.matchAll(
  /\{id:"([^"]+)",name:"([^"]+)"(?:,detail:"([^"]*)")?,price:(\d+)(?:,image:img\("([^"]+)"\))?\}/g,
)].map((match) => ({
  id: match[1],
  name: match[2],
  detail: match[3] || "",
  price: Number(match[4]),
  image: match[5] || "",
}));
const reactCategoriesStart = catalog.indexOf("export const categories");
const reactCategoriesEnd = catalog.indexOf("export const featuredIds", reactCategoriesStart);
assert.ok(reactCategoriesStart >= 0 && reactCategoriesEnd > reactCategoriesStart, "React categories were not found");
const reactCategoryIds = [...catalog.slice(reactCategoriesStart, reactCategoriesEnd).matchAll(/\{\s*id:\s*"(dolma|lahanah|grape|pastries|basbousa|cakes)"\s*,/g)].map((match) => match[1]);
assert.deepEqual(reactCategoryIds, legacy.categoryIds, "React category order or IDs differ from the approved migration baseline");
const legacyCategoryCards = legacy.categoryCards;
const reactCategoryCards = [...catalog.slice(reactCategoriesStart, reactCategoriesEnd).matchAll(
  /^  \{\s*\n([\s\S]*?)^  \},?$/gm,
)].map((match) => {
  const value = match[1];
  return {
    id: value.match(/^\s*id: "([^"]+)"/m)?.[1] || "",
    label: value.match(/^\s*label: "([^"]+)"/m)?.[1] || "",
    description: value.match(/^\s*description: "([^"]+)"/m)?.[1] || "",
    image: value.match(/^\s*image: img\("([^"]+)"\)/m)?.[1] || "",
    alt: value.match(/^\s*imageAlt: "([^"]+)"/m)?.[1] || "",
  };
});
reactCategoryCards.sort((left,right)=>legacyCategoryCards.findIndex(item=>item.id===left.id)-legacyCategoryCards.findIndex(item=>item.id===right.id));
assert.match(categorySection, /CATEGORY_ORDER\s*=\s*\["dolma",\s*"lahanah",\s*"grape",\s*"pastries",\s*"cakes",\s*"basbousa"\]/, "React homepage category order differs from production");
assert.deepEqual(reactCategoryCards, legacyCategoryCards, "React category cards must retain original images, labels, descriptions and alt text");

const legacyIngredients = new Map(Object.entries(legacy.ingredients));
const reactCategoryBlocks = [...catalog.slice(reactCategoriesStart, reactCategoriesEnd).matchAll(
  /^  \{\s*\n([\s\S]*?)^  \},?$/gm,
)];
const reactIngredients = new Map(
  reactCategoryBlocks
    .map((match) => {
      const category = match[1].match(/^\s*id:\s*"([^"]+)"/m)?.[1];
      const values = match[1].match(/^\s*ingredients:\s*\[([^\]]*)\]/m)?.[1];
      if (!category || values === undefined) return null;
      return [category, [...values.matchAll(/"([^"]*)"/g)].map((item) => item[1])];
    })
    .filter(Boolean),
);
assert.deepEqual([...reactIngredients.keys()].sort(), [...legacyIngredients.keys()].sort(), "Ingredient-bearing categories differ");
for (const [category, ingredients] of legacyIngredients) {
  assert.deepEqual(reactIngredients.get(category), ingredients, "Ingredient list differs for " + category);
}

for (const oldProduct of legacyProducts) {
  const product = reactProducts.find((item) => item.name === oldProduct.name);
  assert.ok(product, "Missing React product: " + oldProduct.name);
  assert.equal(product.price, oldProduct.price, "Price mismatch: " + oldProduct.name);
  assert.equal(product.detail, oldProduct.detail, "Product detail mismatch: " + oldProduct.name);
  if (oldProduct.image) {
    assert.ok(
      oldProduct.image.endsWith("/" + product.image + ".png"),
      "Image mismatch: " + oldProduct.name,
    );
  } else {
    assert.equal(product.image, "", "Unexpected image added: " + oldProduct.name);
  }
}

const workerRoutes = new Set(
  [...authWorker.matchAll(
    /(?:case\s+["']([^"']+)["']|pathname\s*===?\s*["']([^"']+)["']|path\s*===?\s*["']([^"']+)["'])/g,
  )].map((match) => match[1] || match[2] || match[3]),
);
assert.equal(workerRoutes.size, 15, "Customer Auth Worker route inventory changed");
for (const route of workerRoutes) {
  assert.ok(reactAccount.includes(route) || googleSignInButton.includes(route), "React account does not call Worker route: " + route);
}

const apiPaths = (source) => [...new Set(
  [...source.matchAll(/["'`](\/admin-inbox\/api\/[^"'`]+)["'`]/g)]
    .map((match) => match[1].replace(/\$\{[^}]+\}/g, "{id}")),
)];
const legacyInboxPaths = legacy.adminInboxPaths;
const reactInboxPaths = apiPaths(reactInbox);
for (const route of legacyInboxPaths) {
  assert.ok(
    reactInboxPaths.some((candidate) => candidate.startsWith(route.split("?")[0]) || route.startsWith(candidate.split("?")[0])),
    "React inbox is missing legacy API path: " + route,
  );
}

const reactFaqStart = faqSection.indexOf('id="faq"');
assert.notEqual(reactFaqStart, -1, "React FAQ section was not found");
const reactFaqEnd = faqSection.indexOf("</section>", reactFaqStart);
const reactFaqBlock = faqSection.slice(reactFaqStart, reactFaqEnd);
const legacyFaqCount = legacy.faqCount;
const reactFaqCount = [...reactFaqBlock.matchAll(/<details\b/g)].length;
assert.equal(legacyFaqCount, 5, "Approved FAQ baseline count changed; review before modifying it");
assert.equal(legacyFaqCount, 5, "Legacy FAQ count changed; review content before migration");
assert.equal(reactFaqCount, legacyFaqCount, "React FAQ count differs from production");

assert.match(cartUtils, /typeof item\.id\s*===\s*"string"/, "Legacy cart id migration is missing");
assert.match(cartUtils, /item\.qty/, "Legacy cart qty migration is missing");
assert.ok(reactStore.includes('localStorage.setItem("dolmaDeliveryArea"'), "Delivery-area persistence is missing");
assert.ok(
  assistant.includes("/^07\\d{9}$/"),
  "Automatic order refresh phone validation regex is incorrect",
);
assert.ok(
  assistant.includes('AI_API+"/web"') && apiConfig.includes("dolma-customer-ai-qwen-dev.bblaock.workers.dev"),
  "Qwen Worker endpoint changed",
);
assert.ok(
  assistant.includes('ORDERS_API+"/customer/orders"') && apiConfig.includes("dolma-orders.bblaock.workers.dev"),
  "Customer order lookup endpoint changed",
);

assert.ok(reactEntry.includes("./styles.css") && !reactEntry.includes("styles/shell.css") && !reactEntry.includes("refinement.css"), "React entry must load the unified Tailwind stylesheet only");
assert.ok(reactShellStyles.includes('@import "tailwindcss"') && reactShellStyles.includes("@theme"), "Tailwind v4 and the shared theme tokens must be enabled");
assert.ok(reactCatalogStyles.includes("const utilities: Record<string, string[]>") && reactCatalogStyles.includes("export function tw"), "Generated Tailwind utility mapping is missing");
assert.ok(
  (reactCheckoutStyles.includes('tw("cart-panel') && reactCheckoutStyles.includes('tw("cart-overlay')) ||
  (reactCheckoutStyles.includes('className="checkout-v3 checkout-v3--cart"') &&
    reactCheckoutStyles.includes('checkout-v3__scroll') &&
    reactCheckoutStyles.includes('from "lucide-react"')),
  "Cart and checkout must use either the mapped legacy components or the new scoped Checkout V3 interface with library icons",
);
assert.ok(reactAssistantStyles.includes('tw("qwen-assistant') && reactAssistantStyles.includes("qwen-assistant-panel"), "Assistant component must use Tailwind utility mapping");
assert.ok(!reactEntry.includes("./styles/shell.css") && !reactEntry.includes("./styles/catalog.css") && !reactEntry.includes("./styles/checkout.css") && !reactEntry.includes("./styles/assistant.css"), "Legacy split CSS imports must stay removed");

for (const route of ["./", "./account/", "./admin-inbox/"]) {
  assert.ok(serviceWorker.includes(route), "PWA shell route missing: " + route);
}
assert.ok(serviceWorker.includes("dolma-shell-react-v5"), "PWA cache version was not bumped");
assert.ok(serviceWorker.includes("isAppAsset"), "PWA static-asset caching is missing");


assert.ok(!authWorker.includes('host === "dolma-react-preview.pages.dev"') && !authWorker.includes('host.endsWith(".dolma-react-preview.pages.dev")'), "Production Auth Worker must not allow React preview origins");
const productionOrdersAllowlistStart = productionOrdersWorker.indexOf("const ALLOWED_ORIGINS = new Set([");
const productionOrdersAllowlistEnd = productionOrdersWorker.indexOf("]);", productionOrdersAllowlistStart);
assert.ok(productionOrdersAllowlistStart >= 0 && productionOrdersAllowlistEnd > productionOrdersAllowlistStart, "Production Orders Worker origin allowlist was not found");
const productionOrdersAllowlist = productionOrdersWorker.slice(productionOrdersAllowlistStart, productionOrdersAllowlistEnd);
assert.ok(!productionOrdersAllowlist.includes("dolma-react-preview.pages.dev"), "Production Orders Worker must not allow React preview origins");
assert.ok(qwenWorker.includes('u.hostname.endsWith(".dolma-react-preview.pages.dev")'), "Qwen Worker does not allow deployment-specific React preview origins");
assert.ok(previewOrdersWorker.includes('url.hostname.endsWith(".dolma-react-preview.pages.dev")'), "Preview Orders Worker does not allow deployment-specific React preview origins");

assert.ok(qwenWorker.includes('https://dolma-react-preview.pages.dev'), "Qwen Worker is missing the exact React preview origin");
assert.ok(qwenWorker.includes('https://dolma.cc') && qwenWorker.includes('https://www.dolma.cc'), "Qwen Worker is missing official storefront origins");
assert.ok(qwenWorker.includes("WEB_ORIGINS.has(origin)"), "Qwen Worker CORS allowlist is not enforced");
assert.ok(apiConfig.includes("dolma-customer-auth-dev.bblaock.workers.dev"), "React API config lost the customer Auth Worker");
assert.ok(apiConfig.includes("dolma-customer-ai-qwen-dev.bblaock.workers.dev"), "React API config lost the Qwen Worker");
assert.ok(apiConfig.includes("dolma-orders-react-preview.bblaock.workers.dev"), "React preview must use its isolated orders Worker");
assert.ok(apiConfig.includes('window.location.hostname.endsWith("." + PREVIEW_HOST)'), "Cloudflare preview subdomains must stay on isolated preview APIs");
assert.ok(apiConfig.includes("dolma-orders.bblaock.workers.dev"), "Production React build must retain the production orders Worker");
assert.match(orderSubmission, /fetch\(ORDERS_API\s*\+\s*"\/order"/, "Checkout does not use the environment-specific orders API");
assert.ok(orderSubmission.includes('isPreviewDeployment ? "" : await getTurnstileToken("checkout")'), "Preview checkout must not wait for a Turnstile token that its isolated Worker does not validate");
assert.ok(orderSubmission.includes("response.text()") && orderSubmission.includes("20000"), "Checkout timeout must cover the complete API response body");
assert.ok(!orderSubmission.includes("window.open(") && !orderSubmission.includes("window.location.assign("), "WhatsApp must not rely on scripted navigation after an async request");
assert.ok(orderSubmission.includes("setWhatsappUrl(url)") && orderSubmission.includes("setOrderSuccess(true)"), "Successful checkout must expose the WhatsApp URL on the success screen");
assert.ok(orderSubmission.indexOf("if (!response.ok || result.ok !== true || !result.orderId)") < orderSubmission.indexOf("setWhatsappUrl(url)"), "WhatsApp handoff must be prepared only after the order API confirms delivery");
assert.ok(assistant.includes('ORDERS_API+"/customer/orders"'), "Customer order lookup does not use the environment-specific orders API");
assert.ok(reactAccount.includes('tw("account-menu-toggle")') && reactAccount.includes('tw("account-menu-drawer")'), "Customer account navigation must stay inside the Tailwind-styled hamburger menu");
assert.match(accountUtils, /!value\s*\|\|\s*value\s*===\s*"overview"\)\s*return\s*"overview"/, "Customer account must open on the overview by default");
assert.ok(reactAccount.includes('ORDERS_API+"/customer/orders/claim"'), "Customer account must claim orders with the six-digit tracking code");
assert.ok(reactAccount.includes('pattern="[0-9A-HJKMNP-TV-Z]{6}"') && reactAccount.includes('inputMode="text"'), "Customer account must accept the six-character alphanumeric tracking code");
assert.ok(reactAccount.includes('new Set(["delivered","rejected"])') && reactAccount.includes('["history","سجل الطلبات"]') && reactAccount.includes('panel==="history"'), "Customer account must expose a separate order-history page in the account menu");
assert.ok(accountUtils.includes('"orders", "history", "support"') && accountIcon.includes("history:<History"), "Order history must be a supported account panel with a dedicated menu icon");
assert.ok(!reactAccount.includes("ordersPhone") && !reactAccount.includes("AccountContactPhone") && !reactAccount.includes("savePhone"), "Customer account must not expose a profile phone number");
assert.ok(previewOrdersWorker.includes("customer_id IS NULL"), "Preview order claim must atomically reject a second account");
assert.ok(previewOrdersWorker.includes("FROM orders WHERE customer_id = ?"), "Preview order history must be scoped to the authenticated account");
assert.ok(!previewOrdersWorker.includes('url.searchParams.get("phone")'), "Preview order history must not be searchable by phone number");
assert.ok(previewOrdersWorker.includes('padStart(6, "0")'), "New preview order IDs must be six-digit tracking codes");
const orderReviewModal = await read("../src/components/storefront/OrderReviewModal.tsx");
assert.ok(orderReviewModal.includes("submissionError: string") && orderReviewModal.includes("role=\"alert\"") && reactStore.includes("submissionError={notice}"), "Checkout failures must be visible inside the active review dialog");
assert.ok(orderReviewModal.includes("whatsappUrl: string") && orderReviewModal.includes('href={whatsappUrl}') && orderReviewModal.includes("checkout-v3__success-whatsapp"), "Success screen must expose WhatsApp through a user-tapped anchor");
assert.ok(orderReviewModal.includes('whatsapp://send?phone=') && orderReviewModal.includes('&text=') && orderReviewModal.includes("toWhatsAppAppUrl(whatsappUrl)") && orderReviewModal.includes("فتح تطبيق واتساب") && orderReviewModal.includes('href={whatsappUrl}'), "Checkout must provide a correctly encoded native WhatsApp app link and browser fallback");
assert.ok(orderReviewModal.includes("trackingCode") && orderReviewModal.includes("كود تتبع طلبك"), "Preview checkout must display the six-digit tracking code");
assert.ok(orderReviewModal.includes("إرسال واتساب") && orderReviewModal.includes("WhatsAppMark"), "Production checkout must clearly label the final WhatsApp send action with its icon");
assert.ok(orderReviewModal.includes("الطلب محفوظ. اضغط الرابط أدناه حتى توصل تفاصيله للإدارة."), "Success screen must clearly require the user to tap WhatsApp before the admin handoff");
assert.match(accountOrderCard, /orderStatusDetails\s*:\s*Record<string,\s*\{\s*label:\s*string;\s*icon:\s*ReactNode\s*\}>/, "Customer account is missing Phosphor order status labels and icons");
assert.ok(!reactAccount.includes("فتح متابعة الطلبات في المتجر"), "Order tracking must be available directly in the customer account");
assert.ok(reactInbox.includes("isPreviewDeployment"), "Admin inbox must switch to safe demo mode on React preview");
assert.ok(previewOrdersWorker.includes('const PREVIEW_ORIGIN = "https://dolma-react-preview.pages.dev";'), "Preview orders Worker origin is not restricted to the exact preview host");
assert.ok(previewOrdersWorker.includes('env.PREVIEW_ONLY !== "true"'), "Preview orders Worker is missing its explicit isolation guard");
assert.ok(previewOrdersWorker.includes('INSERT INTO orders'), "Preview orders Worker does not persist test orders");
assert.ok(!previewOrdersWorker.includes("TELEGRAM_BOT_TOKEN") && !previewOrdersWorker.includes("api.telegram.org"), "Preview orders Worker must not have Telegram side effects");
assert.ok(!reactStore.includes('fetch("https://dolma-orders.bblaock.workers.dev/order"'), "Preview must not send checkout traffic directly to production");
assert.ok(productionOrdersWorker.includes('async function listCatalog'), "Production Orders Worker must expose the shared D1 catalog reader");
assert.ok(productionOrdersWorker.includes('url.pathname === "/catalog"'), "Production Orders Worker must route GET /catalog");
assert.ok(productionOrdersWorker.includes('p.product_id IN ('), "Production checkout must validate selected products against D1");
assert.ok(productionOrdersWorker.includes('p.active=1 AND c.active=1'), "Production checkout must reject inactive products or categories");
assert.ok(!productionOrdersWorker.includes("const PRODUCTS ="), "Production Orders Worker must not keep a second hard-coded product catalog");

console.log(
  "Migration parity checks passed: " + legacyProducts.length + " products, " +
  workerRoutes.size + " auth routes, " + legacyFaqCount +
  " FAQ entries, cart compatibility, delivery persistence, order refresh, Qwen/order endpoints, and PWA routes.",
);
