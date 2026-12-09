import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

const previewOrigin = "https://feature-guest-checkout-preview.dollma.pages.dev";

function createDatabase() {
  const savedOrders = [];
  const product = {
    product_id: "dolma-0",
    name: "نفر دولمة",
    detail: "يكفي لشخص",
    price: 5000,
  };

  return {
    savedOrders,
    prepare(sql) {
      return {
        bind(...values) {
          return {
            first: async () => {
              if (sql.includes("SELECT p.product_id")) return product;
              if (sql.includes("SELECT count FROM customer_rate")) return { count: 0 };
              return null;
            },
            run: async () => {
              if (sql.includes("INSERT INTO orders")) savedOrders.push(values);
              return { meta: { changes: 1 } };
            },
          };
        },
      };
    },
  };
}

test("POST /order accepts a guest from the Pages preview and stores no customer account", async () => {
  const db = createDatabase();
  const request = new Request("https://orders.example/order", {
    method: "POST",
    headers: {
      Origin: previewOrigin,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      customer: {
        name: "Guest Customer",
        phone: "07700000000",
        address: "حي الجامعة، شارع الاختبار، قرب المدرسة",
      },
      deliveryFee: 3000,
      area: "داخل مركز محافظة الديوانية — 3,000 دينار",
      note: "",
      items: [{ id: "dolma-0", qty: 2 }],
    }),
  });

  const response = await worker.fetch(request, {
    PREVIEW_ONLY: "true",
    DB: db,
  });
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.ok, true);
  assert.match(result.orderId, /^PREVIEW-/);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), previewOrigin);
  assert.equal(db.savedOrders.length, 1);
  assert.equal(db.savedOrders[0][1], null, "guest order must not require a customer_id");
  assert.equal(db.savedOrders[0][2], "Guest Customer");
  assert.equal(db.savedOrders[0][3], "07700000000");
  assert.equal(db.savedOrders[0][7], 10000);
  assert.equal(db.savedOrders[0][8], 3000);
  assert.equal(db.savedOrders[0][9], 13000);
});

test("preview order API rejects origins outside the isolated Pages project", async () => {
  const request = new Request("https://orders.example/order", {
    method: "POST",
    headers: {
      Origin: "https://attacker.example",
      "Content-Type": "application/json",
    },
    body: "{}",
  });

  const response = await worker.fetch(request, {
    PREVIEW_ONLY: "true",
    DB: createDatabase(),
  });

  assert.equal(response.status, 403);
});
