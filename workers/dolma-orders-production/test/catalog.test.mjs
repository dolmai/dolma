import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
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
    const response = await worker.fetch(request, { DB: db, TURNSTILE_SECRET: "test-secret", TELEGRAM_BOT_TOKEN: "test-token", TELEGRAM_CHAT_ID: "123" });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.match(body.trackingToken, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(savedOrder[6], 5500);
    assert.equal(savedOrder[8], 8500);
    assert.match(savedOrder[11], /^[a-f0-9]{64}$/);
    assert.notEqual(savedOrder[11], body.trackingToken);
    assert.equal(savedOrder[12] > Math.floor(Date.now() / 1000), true);
    assert.equal(telegramBody.text.includes(body.trackingToken), false);
    assert.match(telegramBody.text, /5,500/);
    assert.match(telegramBody.text, /8,500/);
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



function customerWebhookEnv(order = null) {
  const queries = [];
  const telegramMessages = [];
  const db = {
    prepare(sql) {
      queries.push(sql);
      return {
        bind(...values) {
          return {
            first: async () => {
              if (sql.includes("INSERT INTO customer_rate")) return { count: 1 };
              if (sql.includes("INSERT INTO conversations")) return { id: 7 };
              if (sql.includes("SELECT human_mode")) return { human_mode: 0 };
              if (sql.includes("tracking_token_hash") && order) {
                return order.tracking_token_hash === values[1] && order.tracking_token_expires_at >= values[2] ? { ...order } : null;
              }
              if (sql.includes("AND customer_chat_id = ?") && order) return { ...order };
              return null;
            },
            all: async () => ({ results: [] }),
            run: async () => {
              if (sql.includes("UPDATE orders SET customer_chat_id") && order) {
                order.customer_chat_id = values[0];
                return { meta: { changes: 1 } };
              }
              return { meta: { changes: 1 } };
            },
          };
        },
      };
    },
  };
  return { env: { DB: db, TELEGRAM_CUSTOMER_WEBHOOK_SECRET: "test-webhook-secret", TELEGRAM_CUSTOMER_BOT_TOKEN: "test-customer-bot" }, queries, telegramMessages };
}

async function postCustomerBotUpdate(env, messageText) {
  const originalFetch = globalThis.fetch;
  const sent = [];
  globalThis.fetch = async (_url, options) => {
    const payload = JSON.parse(options.body);
    sent.push(payload);
    return new Response(JSON.stringify({ ok: true, result: { message_id: 456 } }), { status: 200 });
  };
  try {
    const request = new Request("https://orders.example/telegram/customer-webhook", {
      method: "POST",
      headers: { "X-Telegram-Bot-Api-Secret-Token": "test-webhook-secret", "Content-Type": "application/json" },
      body: JSON.stringify({ update_id: 9001, message: { message_id: 1, chat: { id: 77 }, from: { id: 77, first_name: "Test" }, text: messageText } }),
    });
    const response = await worker.fetch(request, env);
    return { response, sent };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("Telegram bot refuses to link an order from its six-character code alone", async () => {
  const { env, queries } = customerWebhookEnv();
  const { response, sent } = await postCustomerBotUpdate(env, "/start A7K29M");
  assert.equal(response.status, 200);
  assert.equal(queries.some(sql => sql.includes("FROM orders WHERE id = ?")), false);
  assert.match(sent[0].text, /رقم الطلب وحده ما يكفي/);
});

test("Telegram bot links only when the secure start payload contains the matching proof token", async () => {
  const token = "A".repeat(43);
  const order = {
    id: "A7K29M", status: "new", total: 8000, delivery_fee: 3000, area: "Test",
    created_at: "2026-12-10T00:00:00Z", customer_chat_id: null,
    tracking_token_hash: createHash("sha256").update(token).digest("hex"),
    tracking_token_expires_at: Math.floor(Date.now() / 1000) + 3600,
  };
  const { env } = customerWebhookEnv(order);
  const { response, sent } = await postCustomerBotUpdate(env, "/start A7K29M" + token);
  assert.equal(response.status, 200);
  assert.equal(order.customer_chat_id, "77");
  assert.equal(sent[0].text.includes(token), false);
  assert.match(sent[0].text, /تم ربط الطلب بمحادثتك/);
});

test("GET /customer/orders no longer exposes orders by phone number", async () => {
  const request = new Request("https://orders.example/customer/orders?phone=07700000000", {
    method: "GET",
    headers: { Origin: "https://dolma.cc" },
  });
  const response = await worker.fetch(request, env);
  const body = await response.json();
  assert.equal(response.status, 410);
  assert.equal(body.ok, false);
  assert.match(body.error, /retired/i);
});
