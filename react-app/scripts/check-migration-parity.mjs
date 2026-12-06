import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const [
  legacyStore,
  reactHome,
  reactEntry,
  reactDesign,
  legacyInbox,
  reactStore,
  reactInbox,
  reactAccount,
  assistant,
  catalog,
  authWorker,
  serviceWorker,
  previewOrdersWorker,
  qwenWorker,
  apiConfig,
] = await Promise.all([
  read("../../index.html"),
  read("../index.html"),
  read("../src/main.tsx"),
  read("../src/legacy-design.css"),
  read("../../admin-inbox/index.html"),
  read("../src/App.tsx"),
  read("../src/InboxApp.tsx"),
  read("../src/AccountApp.tsx"),
  read("../src/Assistant.tsx"),
  read("../src/data/catalog.ts"),
  read("../../auth/worker.js"),
  read("../public/sw.js"),
  read("../../workers/dolma-orders-react-preview/worker.js"),
  read("../../workers/dolma-customer-ai-qwen-dev/worker.js"),
  read("../src/config/endpoints.ts"),
]);

const legacyProducts = [...legacyStore.matchAll(
  /\{name:'([^']+)', detail:'([^']*)', price:'([^']+)'(?:, image:'([^']*)')?\}/g,
)].map((match) => ({
  name: match[1],
  detail: match[2],
  price: Number(match[3].replace(/\D/g, "")),
  image: match[4] || "",
}));

const reactProducts = [...catalog.matchAll(
  /\{id:"([^"]+)",name:"([^"]+)"(?:,detail:"([^"]*)")?,price:(\d+)(?:,image:img\("([^"]+)"\))?\}/g,
)].map((match) => ({
  id: match[1],
  name: match[2],
  detail: match[3] || "",
  price: Number(match[4]),
  image: match[5] || "",
}));

assert.equal(legacyProducts.length, 30, "Legacy catalog count changed; review before migration");
assert.equal(reactProducts.length, legacyProducts.length, "React catalog item count differs from production");
assert.ok(reactEntry.includes('import App from "./App"') && reactEntry.includes('ReactDOM.createRoot(document.getElementById("root")!)'), "React storefront entry must mount the React App component");
assert.ok(assistant.includes('className="qwen-assistant-fab"') && assistant.includes('className="qwen-assistant-panel open"') && assistant.includes('className="qwen-assistant-messages"'), "React assistant must retain the original Qwen visual structure");
assert.ok(!reactHome.includes('id="site-navigation"') && !reactHome.includes('<header class="site-header">'), "React entry must not retain the legacy HTML storefront shell");
assert.ok((reactDesign.match(/Original production stylesheet block/g)||[]).length===57, "All 57 original production CSS blocks must be preserved in order for visual parity");
assert.ok(reactStore.includes('className="app-bottom-nav"') && reactStore.includes('className="subpage active"'), "React storefront must keep the original navigation and subpage layout classes");
assert.ok(reactStore.includes('id="site-navigation"') && reactStore.includes('id="home"'), "React storefront must render the original homepage navigation and home landmarks");
assert.ok(
  reactStore.includes('home:<svg className={className} viewBox="0 0 24 24"') &&
  reactStore.includes('cart:<svg className={className} viewBox="0 0 24 24"') &&
  reactStore.includes('user:<svg className={className} viewBox="0 0 24 24"') &&
  reactStore.includes('search:<svg className={className} viewBox="0 0 24 24"') &&
  reactStore.includes('M7 3h10a2 2 0 0 1 2 2v16H5V5a2 2 0 0 1 2-2Z'),
  "Bottom navigation must retain the original homepage search and exact home, cart and account SVG icons",
);
assert.ok(reactStore.includes('className="freshness-notice"') && reactStore.includes('className="cards"'), "React storefront must retain the original homepage visual sections");
assert.ok(reactHome.includes('<div id="root"></div>') && reactHome.includes('/src/main.tsx'), "Storefront entry must mount the React application, not the legacy HTML page");
assert.ok(reactHome.includes('href="https://dolma.cc/"'), "React storefront canonical URL must use the official domain");
assert.deepEqual(reactProducts.map((item) => item.name), legacyProducts.map((item) => item.name), "React product order differs from production");

const legacyGroupsStart = legacyStore.indexOf("const groups = {");
const legacyGroupsEnd = legacyStore.indexOf("// Curated suggestions", legacyGroupsStart);
const reactCategoriesStart = catalog.indexOf("export const categories");
const reactCategoriesEnd = catalog.indexOf("export const featuredIds", reactCategoriesStart);
assert.ok(legacyGroupsStart >= 0 && legacyGroupsEnd > legacyGroupsStart, "Legacy categories were not found");
assert.ok(reactCategoriesStart >= 0 && reactCategoriesEnd > reactCategoriesStart, "React categories were not found");
const legacyCategoryIds = [...legacyStore.slice(legacyGroupsStart, legacyGroupsEnd).matchAll(/^  ([a-z]+):\s*\{/gm)].map((match) => match[1]);
const reactCategoryIds = [...catalog.slice(reactCategoriesStart, reactCategoriesEnd).matchAll(/\{\s*id:\s*"(dolma|lahanah|grape|pastries|basbousa|cakes)"\s*,/g)].map((match) => match[1]);
assert.deepEqual(reactCategoryIds, legacyCategoryIds, "React category order or IDs differ from production");
const legacyCategoryCards = [...legacyStore.matchAll(/<a class="card" href="#([^"]+)">([\s\S]*?)<\/a>/g)].map((match) => ({
  id: match[1],
  alt: match[2].match(/<img class="category-thumb"[^>]*alt="([^"]+)"/)?.[1] || "",
  image: match[2].match(/<img class="category-thumb"[^>]*src="https:\/\/ik\.imagekit\.io\/fxkqibl4l\/([^"?]+)\.png/)?.[1] || "",
  label: (match[2].match(/<h2>([\s\S]*?)<\/h2>/)?.[1] || "").replace(/<[^>]*>/g, "").trim(),
  description: (match[2].match(/<p>([\s\S]*?)<\/p>/)?.[1] || "").replace(/<[^>]*>/g, "").replace(/←/g, "").trim(),
}));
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
assert.ok(reactStore.includes('const homeCategoryOrder=["dolma","lahanah","grape","pastries","cakes","basbousa"]'), "React homepage category order differs from production");
assert.deepEqual(reactCategoryCards, legacyCategoryCards, "React category cards must retain original images, labels, descriptions and alt text");

const legacyIngredients = new Map(
  [...legacyStore.matchAll(/([a-z]+):\s*\{\s*title:'[^']*',\s*ingredients:\[([^\]]*)\]/g)]
    .map((match) => [match[1], [...match[2].matchAll(/'([^']*)'/g)].map((item) => item[1])]),
);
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
assert.equal(workerRoutes.size, 13, "Customer Auth Worker route inventory changed");
for (const route of workerRoutes) {
  assert.ok(reactAccount.includes(route), "React account does not call Worker route: " + route);
}

const apiPaths = (source) => [...new Set(
  [...source.matchAll(/["'`](\/admin-inbox\/api\/[^"'`]+)["'`]/g)]
    .map((match) => match[1].replace(/\$\{[^}]+\}/g, "{id}")),
)];
const legacyInboxPaths = apiPaths(legacyInbox);
const reactInboxPaths = apiPaths(reactInbox);
for (const route of legacyInboxPaths) {
  assert.ok(
    reactInboxPaths.some((candidate) => candidate.startsWith(route.split("?")[0]) || route.startsWith(candidate.split("?")[0])),
    "React inbox is missing legacy API path: " + route,
  );
}

const legacyFaqStart = legacyStore.indexOf('id="faq"');
const reactFaqStart = reactStore.indexOf('id="faq"');
assert.notEqual(legacyFaqStart, -1, "Legacy FAQ section was not found");
assert.notEqual(reactFaqStart, -1, "React FAQ section was not found");
const legacyFaqEnd = legacyStore.indexOf("</section>", legacyFaqStart);
const reactFaqEnd = reactStore.indexOf("</section>", reactFaqStart);
const legacyFaqBlock = legacyStore.slice(legacyFaqStart, legacyFaqEnd);
const reactFaqBlock = reactStore.slice(reactFaqStart, reactFaqEnd);
const legacyFaqCount = [...legacyFaqBlock.matchAll(/<details\b/g)].length;
const reactFaqCount = [...reactFaqBlock.matchAll(/<details\b/g)].length;
assert.equal(legacyFaqCount, 5, "Legacy FAQ count changed; review content before migration");
assert.equal(reactFaqCount, legacyFaqCount, "React FAQ count differs from production");

assert.ok(reactStore.includes('item.id==="string"'), "Legacy cart id migration is missing");
assert.ok(reactStore.includes("item.qty"), "Legacy cart qty migration is missing");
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

for (const route of ["./", "./account/", "./admin-inbox/"]) {
  assert.ok(serviceWorker.includes(route), "PWA shell route missing: " + route);
}
assert.ok(serviceWorker.includes("dolma-shell-react-v4"), "PWA cache version was not bumped");
assert.ok(serviceWorker.includes("isAppAsset"), "PWA static-asset caching is missing");


assert.ok(authWorker.includes('host === "dolma-react-preview.pages.dev"'), "Auth Worker does not allow the exact React preview origin");
assert.ok(authWorker.includes('host.endsWith(".dolma-react-preview.pages.dev")'), "Auth Worker does not allow deployment-specific React preview origins");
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
assert.ok(reactStore.includes('fetch(ORDERS_API+"/order"'), "Checkout does not use the environment-specific orders API");
assert.ok(assistant.includes('ORDERS_API+"/customer/orders"'), "Customer order lookup does not use the environment-specific orders API");
assert.ok(reactAccount.includes('className="account-menu-toggle"') && reactAccount.includes('className="account-menu-drawer"'), "Customer account navigation must stay inside the hamburger menu");
assert.ok(reactAccount.includes('value==="overview")return "orders"'), "Customer account must open on order tracking by default");
assert.ok(reactAccount.includes('ORDERS_API+"/customer/orders?phone="'), "Customer account must query order history by phone");
assert.ok(reactAccount.includes('orderStatusDetails:Record<string,{label:string;icon:ReactNode}>'), "Customer account is missing Phosphor order status labels and icons");
assert.ok(!reactAccount.includes("فتح متابعة الطلبات في المتجر"), "Order tracking must be available directly in the customer account");
assert.ok(reactInbox.includes("isPreviewDeployment"), "Admin inbox must switch to safe demo mode on React preview");
assert.ok(previewOrdersWorker.includes('const PREVIEW_ORIGIN = "https://dolma-react-preview.pages.dev";'), "Preview orders Worker origin is not restricted to the exact preview host");
assert.ok(previewOrdersWorker.includes('env.PREVIEW_ONLY !== "true"'), "Preview orders Worker is missing its explicit isolation guard");
assert.ok(previewOrdersWorker.includes('INSERT INTO orders'), "Preview orders Worker does not persist test orders");
assert.ok(!previewOrdersWorker.includes("TELEGRAM_BOT_TOKEN") && !previewOrdersWorker.includes("api.telegram.org"), "Preview orders Worker must not have Telegram side effects");
assert.ok(!reactStore.includes('fetch("https://dolma-orders.bblaock.workers.dev/order"'), "Preview must not send checkout traffic directly to production");

console.log(
  "Migration parity checks passed: " + legacyProducts.length + " products, " +
  workerRoutes.size + " auth routes, " + legacyFaqCount +
  " FAQ entries, cart compatibility, delivery persistence, order refresh, Qwen/order endpoints, and PWA routes.",
);
