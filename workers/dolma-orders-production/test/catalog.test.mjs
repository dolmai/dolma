import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

const categoryRows = [{
  id: "dolma",
  label: "دولمة",
  title: "أسعار الدولمة",
  description: "أنواع الدولمة المختلفة",
  image_url: "https://ik.imagekit.io/fxkqibl4l/category.png",
  image_alt: "دولمة",
  ingredients_json: '["أرز العنبر"]',
  sort_order: 10,
}];

const productRows = [{
  product_id: "dolma-0",
  name: "نفر دولمة",
  detail: "يكفي لشخص",
  category: "dolma",
  price: 5000,
  image_url: "https://ik.imagekit.io/fxkqibl4l/product.png",
  sort_order: 10,
}];

const env = {
  DB: {
    prepare(sql) {
      return {
        all: async () => ({
          results: sql.includes("FROM categories") ? categoryRows : productRows,
        }),
      };
    },
  },
};

test("GET /catalog returns active D1 categories and products with CORS", async () => {
  const request = new Request("https://orders.example/catalog", {
    method: "GET",
    headers: { Origin: "https://dolma.cc", Accept: "application/json" },
  });
  const response = await worker.fetch(request, env);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "https://dolma.cc");
  assert.equal(body.ok, true);
  assert.deepEqual(body.categories[0].ingredients, ["أرز العنبر"]);
  assert.equal(body.products[0].product_id, "dolma-0");
  assert.equal(body.products[0].price, 5000);
  assert.equal(body.preview, undefined);
});

test("GET /catalog rejects unapproved origins", async () => {
  const request = new Request("https://orders.example/catalog", {
    method: "GET",
    headers: { Origin: "https://attacker.example" },
  });
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 403);
});

test("POST /catalog is rejected", async () => {
  const request = new Request("https://orders.example/catalog", {
    method: "POST",
    headers: { Origin: "https://dolma.cc" },
    body: "{}",
  });
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 405);
});
