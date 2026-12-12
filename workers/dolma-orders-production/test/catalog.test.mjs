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

test("production Orders Worker rejects React preview origins without granting CORS", async () => {
  const previewOrigin = "https://maintenance-disable-customer.dolma-react-preview.pages.dev";
  const request = new Request("https://orders.example/catalog", {
    method: "GET",
    headers: { Origin: previewOrigin },
  });
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), null);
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

test("checkout uses the D1 price and persists the D1-derived total", async () => {
  let savedOrder = null;
  let telegramBody = null;
  const orderProduct = {
    product_id: "dolma-0",
    name: "نفر دولمة",
    detail: "يكفي لشخص",
    price: 5500,
  };
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            first: async () => sql.includes("RETURNING count") ? { count: 1 } : null,
            all: async () => sql.includes("FROM products p")
              ? { results: [orderProduct] }
              : { results: [] },
            run: async () => {
              if (sql.includes("INSERT INTO orders")) savedOrder = values;
              return { meta: { changes: 1 } };
            },
          };
        },
      };
    },
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (String(url).includes("/siteverify")) return new Response(JSON.stringify({ success: true, action: "checkout", hostname: "dolma.cc" }), { status: 200 });
    telegramBody = JSON.parse(options.body);
    return new Response(JSON.stringify({ ok: true, result: { message_id: 987 } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  try {
    const request = new Request("https://orders.example/order", {
      method: "POST",
      headers: { Origin: "https://dolma.cc", "Content-Type": "application/json" },
      body: JSON.stringify({
        turnstileToken: "test-turnstile-token",
        customer: { name: "Test Customer", phone: "07700000000", address: "Baghdad, test street" },
        items: [{ id: "dolma-0", qty: 1, price: 1 }],
        deliveryFee: 3000,
      }),
    });
    const response = await worker.fetch(request, { DB: db, TURNSTILE_SECRET: "test-secret", TELEGRAM_BOT_TOKEN: "test-token", TELEGRAM_CHAT_ID: "123", TELEGRAM_CUSTOMER_BOT_USERNAME: "customersbdolmabot" });
    const body = await response.json();
    assert.equal(response.status, 200, JSON.stringify(body));
    assert.equal(body.ok, true);
    assert.match(body.orderId, /^[0-9A-HJKMNP-TV-Z]{6}$/);
    assert.equal(body.orderMessage, telegramBody.text);
    assert.match(body.orderMessage, /📌 طلب جديد/);
    assert.match(body.orderMessage, new RegExp("🔖 كود التتبع : " + body.orderId));
    assert.match(body.orderMessage, /👤 معلومات العميل/);
    assert.match(body.orderMessage, /📍 التوصيل/);
    assert.match(body.orderMessage, /🧾 تفاصيل الطلب/);
    assert.match(body.orderMessage, /5,500/);
    assert.match(body.orderMessage, /8,500/);
    assert.match(body.orderMessage, /\*الإجمالي: 8,500 د\.ع\*/);
    assert.equal(savedOrder[7], 5500);
    assert.equal(savedOrder[9], 8500);
    assert.equal(body.customerLink, null); // Guest checkout has no Telegram customer-link URL when the customer bot is disabled.
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("preview checkout saves to preview D1 without contacting the admin Telegram bot", async () => {
  let savedOrder = null;
  let telegramCalled = false;
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            first: async () => ({ count: 1 }),
            all: async () => sql.includes("FROM products p")
              ? { results: [{ product_id: "dolma-0", name: "نفر دولمة", detail: "يكفي لشخص", price: 5000 }] }
              : { results: [] },
            run: async () => {
              if (sql.includes("INSERT INTO orders")) savedOrder = values;
              return { meta: { changes: 1 } };
            },
          };
        },
      };
    },
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes("/siteverify")) {
      return new Response(JSON.stringify({
        success: true, action: "checkout",
        hostname: "maintenance-disable-customer.dolma-react-preview.pages.dev",
      }), { status: 200 });
    }
    telegramCalled = true;
    return new Response(JSON.stringify({ ok: true, result: { message_id: 987 } }), { status: 200 });
  };
  try {
    const origin = "https://maintenance-disable-customer.dolma-react-preview.pages.dev";
    const preflight = await worker.fetch(new Request("https://orders.example/order", {
      method: "OPTIONS",
      headers: { Origin: origin, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type" },
    }), { PREVIEW_ONLY: "true" });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), origin);

    const request = new Request("https://orders.example/order", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({
        turnstileToken: "preview-turnstile-token",
        customer: { name: "Preview Customer", phone: "07700000000", address: "Test street" },
        items: [{ id: "dolma-0", qty: 1 }],
        deliveryFee: 3000,
      }),
    });
    const response = await worker.fetch(request, { DB: db, TURNSTILE_SECRET: "test-secret", PREVIEW_ONLY: "true" });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.match(body.orderId, /^[0-9A-HJKMNP-TV-Z]{6}$/);
    assert.equal(telegramCalled, false);
    assert.ok(savedOrder);
    assert.equal(savedOrder[10], null);
    assert.equal(savedOrder[11], null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("checkout rejects products that are not active in the shared catalog", async () => {
  let telegramCalled = false;
  const db = {
    prepare(sql) {
      return {
        bind() {
          return {
            first: async () => sql.includes("RETURNING count") ? { count: 1 } : null,
            all: async () => ({ results: [] }),
            run: async () => ({ meta: { changes: 1 } }),
          };
        },
      };
    },
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    if (String(url).includes("/siteverify")) return new Response(JSON.stringify({ success: true, action: "checkout", hostname: "dolma.cc" }), { status: 200 });
    telegramCalled = true;
    return new Response(JSON.stringify({ ok: true, result: { message_id: 987 } }), { status: 200 });
  };
  try {
    const request = new Request("https://orders.example/order", {
      method: "POST",
      headers: { Origin: "https://dolma.cc", "Content-Type": "application/json" },
      body: JSON.stringify({
        turnstileToken: "test-turnstile-token",
        customer: { name: "Test Customer", phone: "07700000000", address: "Baghdad, test street" },
        items: [{ id: "disabled-product", qty: 1 }],
        deliveryFee: 3000,
      }),
    });
    const response = await worker.fetch(request, { DB: db, TURNSTILE_SECRET: "test-secret", TELEGRAM_BOT_TOKEN: "test-token", TELEGRAM_CHAT_ID: "123" });
    assert.equal(response.status, 400);
    assert.equal(telegramCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("OPTIONS preflight allows browser Authorization header for authenticated checkout", async () => {
  const request = new Request("https://orders.example/order", {
    method: "OPTIONS",
    headers: {
      Origin: "https://dolma.cc",
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "authorization,content-type",
    },
  });
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "https://dolma.cc");
  assert.match(response.headers.get("Access-Control-Allow-Methods") || "", /POST/);
  assert.match(response.headers.get("Access-Control-Allow-Headers") || "", /authorization/i);
  assert.match(response.headers.get("Access-Control-Allow-Headers") || "", /content-type/i);
});


test("customer tracking bot webhook stays disabled even when the old enable flag is true", async () => {
  const request = new Request("https://orders.example/telegram/customer-webhook", {
    method: "POST",
    headers: { "X-Telegram-Bot-Api-Secret-Token": "customer-secret" },
    body: JSON.stringify({ update_id: 1, message: { chat: { id: 123 }, text: "/start" } }),
  });
  const response = await worker.fetch(request, {
    TELEGRAM_CUSTOMER_BOT_TOKEN: "customer-token",
    TELEGRAM_CUSTOMER_WEBHOOK_SECRET: "customer-secret",
    CUSTOMER_BOT_ENABLED: "true",
  });
  assert.equal(response.status, 410);
});

test("customer Telegram messaging endpoints stay disabled even when the old enable flag is set", async () => {
  const request = new Request("https://orders.example/admin-inbox/api/summary", {
    method: "GET",
    headers: { Origin: "https://dolma.cc" },
  });
  const response = await worker.fetch(request, {
    CUSTOMER_BOT_ENABLED: "true",
    TELEGRAM_BOT_TOKEN: "admin-token",
    TELEGRAM_CUSTOMER_BOT_TOKEN: "customer-token",
  });
  assert.equal(response.status, 410);
});

test("admin bot replies do not relay messages through the disabled customer bot", async () => {
  const originalFetch = globalThis.fetch;
  let telegramCalled = false;
  globalThis.fetch = async () => {
    telegramCalled = true;
    return new Response(JSON.stringify({ ok: true, result: true }), { status: 200 });
  };
  try {
    const request = new Request("https://orders.example/telegram/webhook", {
      method: "POST",
      headers: { "X-Telegram-Bot-Api-Secret-Token": "admin-secret", "Content-Type": "application/json" },
      body: JSON.stringify({
        message: {
          chat: { id: 123 },
          from: { id: 123 },
          reply_to_message: { message_id: 456 },
          text: "رد إداري"
        }
      }),
    });
    const response = await worker.fetch(request, {
      TELEGRAM_WEBHOOK_SECRET: "admin-secret",
      TELEGRAM_CHAT_ID: "123",
      TELEGRAM_ADMIN_IDS: "123",
      TELEGRAM_BOT_TOKEN: "admin-token",
      TELEGRAM_CUSTOMER_BOT_TOKEN: "customer-token",
    });
    assert.equal(response.status, 200);
    assert.equal(telegramCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("scheduled sync keeps the admin bot active and detaches the customer bot webhook", async () => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return new Response(JSON.stringify({ ok: true, result: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  try {
    let scheduledWork;
    worker.scheduled({}, {
      TELEGRAM_BOT_TOKEN: "admin-token",
      TELEGRAM_CHAT_ID: "123",
      TELEGRAM_WEBHOOK_SECRET: "admin-secret",
      TELEGRAM_CUSTOMER_BOT_TOKEN: "customer-token",
    }, {
      waitUntil(promise) { scheduledWork = promise; },
    });
    await scheduledWork;
    assert.ok(calls.some(url => url.includes("botadmin-token/setWebhook")));
    assert.ok(calls.some(url => url.includes("botcustomer-token/deleteWebhook")));
    assert.equal(calls.some(url => url.includes("botcustomer-token/getWebhookInfo")), false);
    assert.equal(calls.some(url => url.includes("botcustomer-token/setWebhook")), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("guest tracking code can be claimed once by the authenticated account only", async () => {
  const token = "a".repeat(64);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, "0")).join("");
  let order = { id: "A1B2C3", customer_id: null };
  const authDb = {
    prepare(sql) {
      return { bind(hash) { return { first: async () => {
        assert.equal(hash, tokenHash);
        return { id: "customer-one" };
      } }; } };
    },
  };
  const db = {
    prepare(sql) {
      return { bind(...values) {
        return {
          first: async () => {
            if (sql.includes("RETURNING count")) return { count: 1 };
            if (sql.startsWith("SELECT id, customer_id FROM orders")) return { ...order };
            if (sql.startsWith("SELECT customer_id FROM orders")) return { customer_id: order.customer_id };
            return null;
          },
          run: async () => {
            if (sql.startsWith("UPDATE orders SET customer_id")) {
              if (order.customer_id === null) {
                order.customer_id = values[0];
                return { meta: { changes: 1 } };
              }
              return { meta: { changes: 0 } };
            }
            return { meta: { changes: 1 } };
          },
        };
      } };
    },
  };
  const request = () => new Request("https://orders.example/customer/orders/claim", {
    method: "POST",
    headers: { Origin: "https://dolma.cc", Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ code: "A1B2C3" }),
  });
  const first = await worker.fetch(request(), { DB: db, AUTH_DB: authDb });
  assert.equal(first.status, 200);
  assert.equal(order.customer_id, "customer-one");

  const otherAuthDb = {
    prepare() { return { bind() { return { first: async () => ({ id: "customer-two" }) }; } }; },
  };
  const second = await worker.fetch(request(), { DB: db, AUTH_DB: otherAuthDb });
  assert.equal(second.status, 409);
  assert.equal(order.customer_id, "customer-one");
});

test("authenticated checkout stores the customer resolved from the verified session", async () => {
  const token = "d".repeat(64);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, "0")).join("");
  let savedOrder = null;
  const orderProduct = { product_id: "dolma-0", name: "نفر دولمة", detail: "يكفي لشخص", price: 5500 };
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            first: async () => sql.includes("RETURNING count") ? { count: 1 } : null,
            all: async () => sql.includes("FROM products p") ? { results: [orderProduct] } : { results: [] },
            run: async () => {
              if (sql.includes("INSERT INTO orders")) savedOrder = { sql, values };
              return { meta: { changes: 1 } };
            },
          };
        },
      };
    },
  };
  const authDb = {
    prepare(sql) {
      assert.match(sql, /customer_sessions/);
      return {
        bind(hash) {
          assert.equal(hash, tokenHash);
          return { first: async () => ({ id: "customer-authenticated" }) };
        },
      };
    },
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (String(url).includes("/siteverify")) return new Response(JSON.stringify({ success: true, action: "checkout", hostname: "dolma.cc" }), { status: 200 });
    return new Response(JSON.stringify({ ok: true, result: { message_id: 988 } }), { status: 200 });
  };
  try {
    const request = new Request("https://orders.example/order", {
      method: "POST",
      headers: { Origin: "https://dolma.cc", Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({
        turnstileToken: "test-turnstile-token",
        customer: { name: "Signed In Customer", phone: "07700000000", address: "Test street" },
        items: [{ id: "dolma-0", qty: 1 }],
        deliveryFee: 3000,
      }),
    });
    const response = await worker.fetch(request, {
      DB: db, AUTH_DB: authDb, TURNSTILE_SECRET: "test-secret",
      TELEGRAM_BOT_TOKEN: "test-token", TELEGRAM_CHAT_ID: "123",
    });
    const body = await response.json();
    assert.equal(response.status, 200, JSON.stringify(body));
    assert.equal(body.ok, true);
    assert.ok(savedOrder);
    assert.match(savedOrder.sql, /customer_id/);
    assert.equal(savedOrder.values[1], "customer-authenticated");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("account order history is scoped to the authenticated customer id", async () => {
  const token = "b".repeat(64);
  let queriedCustomer = "";
  const authDb = {
    prepare() { return { bind() { return { first: async () => ({ id: "customer-owned" }) }; } }; },
  };
  const db = {
    prepare(sql) {
      return { bind(customerId) {
        queriedCustomer = customerId;
        return { all: async () => ({ results: [{ id: "A1B2C3", status: "delivered", lines_json: '["نفر دولمة × 1 = 5,000 د.ع"]', total: 8000, delivery_fee: 3000, created_at: "2026-12-11T00:00:00.000Z" }] }) };
      } };
    },
  };
  const request = new Request("https://orders.example/customer/orders", {
    method: "GET",
    headers: { Origin: "https://dolma.cc", Authorization: "Bearer " + token },
  });
  const response = await worker.fetch(request, { DB: db, AUTH_DB: authDb });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(queriedCustomer, "customer-owned");
  assert.equal(body.orders[0].id, "A1B2C3");
  assert.equal(body.orders[0].items.length, 1);
});


test("preview reorder confirmation stores the order without sending Telegram", async () => {
  const token = "c".repeat(64);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, "0")).join("");
  let telegramCalled = false;
  const draft = {
    id: "A1B2C3",
    customer_id: "preview-customer",
    source_order_id: "D4E5F6",
    customer_name: "Preview Customer",
    customer_phone: "07700000000",
    customer_address: "Test street",
    area: "الجامعة",
    draft_json: JSON.stringify({ version: 1, sourceOrderId: "D4E5F6", lines: ["نفر دولمة × 1 = 5,000 د.ع"], items: [{ id: "dolma-0", qty: 1 }], subtotal: 5000, deliveryFee: 3000, total: 8000 }),
    status: "pending",
    created_at: new Date().toISOString(),
  };
  const authDb = {
    prepare() { return { bind(hash) { return { first: async () => { assert.equal(hash, tokenHash); return { id: "preview-customer" }; } }; } }; },
  };
  const statements = [];
  const db = {
    prepare(sql) {
      return { bind(...values) {
        return {
          first: async () => sql.includes("FROM order_reorder_drafts") ? draft : null,
          run: async () => { statements.push({ sql, values }); return { meta: { changes: 1 } }; },
        };
      } };
    },
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { telegramCalled = true; throw new Error("Preview must not call Telegram"); };
  try {
    const request = new Request("https://orders.example/customer/orders/reorder/confirm", {
      method: "POST",
      headers: { Origin: "https://dolma.cc", Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: "A1B2C3" }),
    });
    const response = await worker.fetch(request, { DB: db, AUTH_DB: authDb, PREVIEW_ONLY: "true" });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.previewOnly, true);
    assert.equal(telegramCalled, false);
    assert.ok(statements.some(entry => entry.sql.includes("INSERT INTO orders")));
    assert.ok(statements.some(entry => entry.sql.includes("status = 'confirmed'")));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("production order API rejects the isolated preview Pages origin", async () => {
  const request = new Request("https://orders.example/catalog", {
    method: "GET",
    headers: { Origin: "https://dolma-react-preview.pages.dev", Accept: "application/json" },
  });
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), null);
});
