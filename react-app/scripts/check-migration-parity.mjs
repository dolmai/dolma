import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const [
  legacyStore,
  legacyInbox,
  reactStore,
  reactInbox,
  reactAccount,
  assistant,
  catalog,
  authWorker,
  serviceWorker,
] = await Promise.all([
  read("../../index.html"),
  read("../../admin-inbox/index.html"),
  read("../src/App.tsx"),
  read("../src/InboxApp.tsx"),
  read("../src/AccountApp.tsx"),
  read("../src/Assistant.tsx"),
  read("../src/data/catalog.ts"),
  read("../../auth/worker.js"),
  read("../public/sw.js"),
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

const legacyIngredients = new Map(
  [...legacyStore.matchAll(/([a-z]+):\s*\{\s*title:'[^']*',\s*ingredients:\[([^\]]*)\]/g)]
    .map((match) => [match[1], [...match[2].matchAll(/'([^']*)'/g)].map((item) => item[1])]),
);
const reactCategoryBlocks = [...catalog.slice(reactCategoriesStart, reactCategoriesEnd).matchAll(
  /^  \\{\\s*\\n([\\s\\S]*?)^  \\},?$/gm,
)];
const reactIngredients = new Map(
  reactCategoryBlocks
    .map((match) => {
      const category = match[1].match(/^\\s*id:\\s*"([^"]+)"/m)?.[1];
      const values = match[1].match(/^\\s*ingredients:\\s*\\[([^\\]]*)\\]/m)?.[1];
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
  assistant.includes("dolma-customer-ai-qwen-dev.bblaock.workers.dev/web"),
  "Qwen Worker endpoint changed",
);
assert.ok(
  assistant.includes("dolma-orders.bblaock.workers.dev/customer/orders"),
  "Customer order lookup endpoint changed",
);

for (const route of ["./", "./account/", "./admin-inbox/"]) {
  assert.ok(serviceWorker.includes(route), "PWA shell route missing: " + route);
}
assert.ok(serviceWorker.includes("dolma-shell-react-v3"), "PWA cache version was not bumped");
assert.ok(serviceWorker.includes("isAppAsset"), "PWA static-asset caching is missing");

console.log(
  "Migration parity checks passed: " + legacyProducts.length + " products, " +
  workerRoutes.size + " auth routes, " + legacyFaqCount +
  " FAQ entries, cart compatibility, delivery persistence, order refresh, Qwen/order endpoints, and PWA routes.",
);
