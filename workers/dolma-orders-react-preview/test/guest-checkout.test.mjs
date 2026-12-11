import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

const previewOrigin = "https://feature-guest-checkout-preview.dollma.pages.dev";

function createDatabase() {
  const savedOrders = [];
  const orderRows = [];
  const rateCounts = new Map();
  const product = { product_id: "dolma-0", name: "نفر دولمة", detail: "يكفي لشخص", price: 5000 };
  return {
    savedOrders,
    orderRows,
    prepare(sql) {
      return {
        bind(...values) {
          return {
            first: async () => {
              if (sql.includes("SELECT p.product_id")) return product;
              if (sql.includes("SELECT id FROM orders WHERE id = ?")) return orderRows.find(row => row.id === values[0]) || null;
              if (sql.includes("SELECT id, customer_id FROM orders WHERE id = ?")) {
                const row = orderRows.find(item => item.id === values[0]);
                return row ? { id: row.id, customer_id: row.customer_id } : null;
              }
              if (sql.includes("SELECT customer_id FROM orders WHERE id = ?")) {
                const row = orderRows.find(item => item.id === values[0]);
                return row ? { customer_id: row.customer_id } : null;
              }
              if (sql.includes("INSERT INTO customer_rate")) {
                const count = (rateCounts.get(values[0]) || 0) + 1;
                rateCounts.set(values[0], count);
                return { count };
              }
              return null;
            },
            all: async () => sql.includes("FROM orders WHERE customer_id = ?")
              ? { results: orderRows.filter(row => row.customer_id === values[0]) } : { results: [] },
            run: async () => {
              if (sql.includes("INSERT INTO orders")) {
                savedOrders.push(values);
                orderRows.push({ id: values[0], customer_id: values[1], status: "new", lines_json: values[6],
                  subtotal: values[7], delivery_fee: values[8], total: values[9], created_at: new Date().toISOString() });
              }
              if (sql.includes("INSERT OR IGNORE INTO customer_rate")) rateCounts.set(values[0], (rateCounts.get(values[0]) || 0) + 1);
              if (sql.includes("UPDATE orders SET customer_id")) {
                const row = orderRows.find(item => item.id === values[1]);
                if (row && row.customer_id === null) { row.customer_id = values[0]; return { meta: { changes: 1 } }; }
                return { meta: { changes: 0 } };
              }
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
  assert.match(result.orderId, /^\d{6}$/);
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


test("six-digit tracking code links an order to one authenticated account only", async () => {
  const db = createDatabase();
  db.orderRows.push({ id: "123456", customer_id: null, status: "new", lines_json: '["نفر دولمة × 1"]',
    subtotal: 5000, delivery_fee: 3000, total: 8000, created_at: new Date().toISOString() });
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.match(String(url), /dolma-customer-auth-preview\.bblaock\.workers\.dev\/api\/auth\/me$/);
    return new Response(JSON.stringify({ customer: { id: "a".repeat(32) } }), { status: 200 });
  };
  try {
    const request = new Request("https://orders.example/customer/orders/claim", {
      method: "POST", headers: { Origin: previewOrigin, Authorization: "Bearer " + "b".repeat(64), "Content-Type": "application/json" },
      body: JSON.stringify({ code: "123456" })
    });
    const response = await worker.fetch(request, { PREVIEW_ONLY: "true",
      AUTH_API: "https://dolma-customer-auth-preview.bblaock.workers.dev", DB: db });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.linked, true);
    assert.equal(db.orderRows[0].customer_id, "a".repeat(32));
  } finally { globalThis.fetch = originalFetch; }
});

test("a second customer cannot claim an order already linked to another account", async () => {
  const db = createDatabase();
  db.orderRows.push({ id: "123456", customer_id: "a".repeat(32), status: "new", lines_json: "[]",
    subtotal: 5000, delivery_fee: 3000, total: 8000, created_at: new Date().toISOString() });
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ customer: { id: "c".repeat(32) } }), { status: 200 });
  try {
    const request = new Request("https://orders.example/customer/orders/claim", {
      method: "POST", headers: { Origin: previewOrigin, Authorization: "Bearer " + "d".repeat(64), "Content-Type": "application/json" },
      body: JSON.stringify({ code: "123456" })
    });
    const response = await worker.fetch(request, { PREVIEW_ONLY: "true",
      AUTH_API: "https://dolma-customer-auth-preview.bblaock.workers.dev", DB: db });
    const body = await response.json();
    assert.equal(response.status, 409);
    assert.match(body.error, /مربوط بحساب ثاني/);
    assert.equal(db.orderRows[0].customer_id, "a".repeat(32));
  } finally { globalThis.fetch = originalFetch; }
});

test("customer order list requires a valid account session and ignores phone lookup", async () => {
  const db = createDatabase();
  const request = new Request("https://orders.example/customer/orders?phone=07700000000", {
    method: "GET", headers: { Origin: previewOrigin }
  });
  const response = await worker.fetch(request, { PREVIEW_ONLY: "true",
    AUTH_API: "https://dolma-customer-auth-preview.bblaock.workers.dev", DB: db });
  assert.equal(response.status, 401);
});


test("POST /order automatically links an authenticated customer's preview order", async () => {
  const db = createDatabase();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.match(String(url), /dolma-customer-auth-preview\\.bblaock\\.workers\\.dev\\/api\\/auth\\/me$/);
    return new Response(JSON.stringify({ customer: { id: "e".repeat(32) } }), { status: 200 });
  };
  try {
    const request = new Request("https://orders.example/order", {
      method: "POST",
      headers: { Origin: previewOrigin, Authorization: "Bearer " + "f".repeat(64), "Content-Type": "application/json" },
      body: JSON.stringify({
        customer: { name: "Signed Customer", phone: "07700000000", address: "حي الجامعة، شارع الاختبار، قرب المدرسة" },
        deliveryFee: 3000, area: "مركز الديوانية", note: "", items: [{ id: "dolma-0", qty: 1 }]
      })
    });
    const response = await worker.fetch(request, {
      PREVIEW_ONLY: "true", AUTH_API: "https://dolma-customer-auth-preview.bblaock.workers.dev", DB: db
    });
    const result = await response.json();
    assert.equal(response.status, 200);
    assert.equal(result.ok, true);
    assert.equal(db.savedOrders[0][1], "e".repeat(32));
  } finally { globalThis.fetch = originalFetch; }
});
