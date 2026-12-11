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
    assert.match(body.orderId, /^\d{6}$/);
    assert.equal(body.orderMessage, telegramBody.text);
    assert.match(body.orderMessage, /📌 طلب جديد/);
    assert.match(body.orderMessage, new RegExp("🔖 كود التتبع : " + body.orderId));
    assert.match(body.orderMessage, /👤 معلومات العميل/);
    assert.match(body.orderMessage, /📍 التوصيل/);
    assert.match(body.orderMessage, /🧾 تفاصيل الطلب/);
    assert.match(body.orderMessage, /5,500/);
    assert.match(body.orderMessage, /8,500/);
    assert.match(body.orderMessage, /\*الإجمالي: 8,500 د\.ع\*/);
    assert.equal(savedOrder[1], null, "guest checkout keeps customer_id empty");
    assert.equal(savedOrder[7], 5500);
    assert.equal(savedOrder[9], 8500);
    assert.equal(body.customerLink, undefined);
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
    assert.match(body.orderId, /^\d{6}$/);
    assert.equal(telegramCalled, false);
    assert.ok(savedOrder);
    assert.equal(savedOrder[1], null);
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


test("authenticated checkout persists the verified customer ID; it never trusts a client-supplied ID", async () => {
  let savedOrder = null;
  const customerId = "customer-verified-id";
  const token = "a".repeat(64);
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            first: async () => sql.includes("RETURNING count") ? { count: 1 } : null,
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
  const authDb = {
    prepare(sql) {
      assert.match(sql, /customer_sessions/);
      assert.match(sql, /customer_access_controls/);
      return { bind(hash) {
        return { first: async () => {
          const expected = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)))]
            .map(value => value.toString(16).padStart(2, "0")).join("");
          assert.equal(hash, expected);
          return { id: customerId };
        }};
      }};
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
        customer: { name: "Signed Customer", phone: "07700000000", address: "Baghdad, test street" },
        customerId: "attacker-controlled-id",
        items: [{ id: "dolma-0", qty: 1 }],
        deliveryFee: 3000,
      }),
    });
    const response = await worker.fetch(request, {
      DB: db, AUTH_DB: authDb, TURNSTILE_SECRET: "test-secret",
      TELEGRAM_BOT_TOKEN: "test-token", TELEGRAM_CHAT_ID: "123",
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(savedOrder[1], customerId);
    assert.notEqual(savedOrder[1], "attacker-controlled-id");
  } finally { globalThis.fetch = originalFetch; }
});


test("reorder draft uses a separate table, current catalog prices, and confirms once", async () => {
  const customerId = "verified-customer";
  const token = "b".repeat(64);
  const sourceOrder = {
    id: "123456", status: "delivered", customer_name: "Test Customer",
    customer_phone: "07700000000", customer_address: "Test street",
    area: "مركز الديوانية", lines_json: JSON.stringify(["نفر دولمة (يكفي لشخص) × 2 = 10,000 د.ع"]),
    delivery_fee: 3000
  };
  let draftRow = null;
  let savedOrder = null;
  let telegramCalls = 0;
  const db = {
    prepare(sql) {
      return {
        all: async () => sql.includes("FROM products p")
          ? { results: [{ product_id: "dolma-0", name: "نفر دولمة", detail: "يكفي لشخص", price: 6000 }] }
          : { results: [] },
        bind(...values) {
          return {
            first: async () => {
              if (sql.includes("RETURNING count")) return { count: 1 };
              if (sql.includes("SELECT id FROM orders WHERE id = ?")) return null;
              if (sql.includes("FROM orders WHERE id = ? AND customer_id = ?")) return sourceOrder;
              if (sql.includes("FROM order_reorder_drafts WHERE id = ? AND customer_id = ?")) return draftRow;
              return null;
            },
            all: async () => ({ results: [] }),
            run: async () => {
              if (sql.includes("INSERT INTO order_reorder_drafts")) {
                draftRow = {
                  id: values[0], customer_id: values[1], source_order_id: values[2],
                  customer_name: values[3], customer_phone: values[4], customer_address: values[5],
                  area: values[6], draft_json: values[7], status: "pending", created_at: values[8]
                };
              } else if (sql.includes("UPDATE order_reorder_drafts SET status = 'confirming'")) {
                if (draftRow?.status === "pending") draftRow.status = "confirming";
                else return { meta: { changes: 0 } };
              } else if (sql.includes("UPDATE order_reorder_drafts SET status = 'confirmed'")) {
                draftRow.status = "confirmed";
              } else if (sql.includes("INSERT INTO orders")) {
                savedOrder = {
                  id: values[0], status: "new", customer_id: values[1],
                  customer_name: values[2], customer_phone: values[3], customer_address: values[4],
                  area: values[5], lines_json: values[6], subtotal: values[7],
                  delivery_fee: values[8], total: values[9]
                };
              } else if (sql.includes("UPDATE orders SET admin_chat_id")) {
                savedOrder.admin_chat_id = values[0];
                savedOrder.admin_message_id = values[1];
              }
              return { meta: { changes: 1 } };
            }
          };
        }
      };
    }
  };
  const authDb = {
    prepare(sql) {
      assert.match(sql, /customer_sessions/);
      return { bind: () => ({ first: async () => ({ id: customerId }) }) };
    }
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.match(String(url), /api\.telegram\.org/);
    telegramCalls += 1;
    const payload = JSON.parse(options.body);
    assert.match(payload.text, /إعادة طلب من الطلب #123456/);
    assert.match(payload.text, /12,000/);
    return new Response(JSON.stringify({ ok: true, result: { message_id: 456 } }), { status: 200 });
  };
  const headers = { Origin: "https://dolma.cc", Authorization: "Bearer " + token, "Content-Type": "application/json" };
  const env = { DB: db, AUTH_DB: authDb, TELEGRAM_BOT_TOKEN: "admin-token", TELEGRAM_CHAT_ID: "123" };
  try {
    const draftResponse = await worker.fetch(new Request("https://orders.example/customer/orders/reorder/draft", {
      method: "POST", headers, body: JSON.stringify({ sourceOrderId: "123456" })
    }), env);
    const draft = await draftResponse.json();
    assert.equal(draftResponse.status, 200);
    assert.equal(draft.ok, true);
    assert.equal(telegramCalls, 0, "draft must not reach Telegram before confirmation");
    assert.equal(draftRow.status, "pending");
    assert.equal(savedOrder, null, "draft must not be inserted into the constrained orders table");
    assert.equal(JSON.parse(draftRow.draft_json).subtotal, 12000, "reorder uses current catalog prices");

    const confirm = () => worker.fetch(new Request("https://orders.example/customer/orders/reorder/confirm", {
      method: "POST", headers, body: JSON.stringify({ orderId: draft.orderId })
    }), env);
    const confirmResponse = await confirm();
    const confirmed = await confirmResponse.json();
    assert.equal(confirmResponse.status, 200);
    assert.equal(confirmed.ok, true);
    assert.equal(draftRow.status, "confirmed");
    assert.equal(savedOrder.status, "new");
    assert.equal(savedOrder.subtotal, 12000);
    assert.equal(savedOrder.admin_message_id, 456);
    assert.equal(telegramCalls, 1);

    const repeatedResponse = await confirm();
    const repeated = await repeatedResponse.json();
    assert.equal(repeatedResponse.status, 200);
    assert.equal(repeated.alreadyConfirmed, true);
    assert.equal(telegramCalls, 1, "repeated confirmation must not duplicate Telegram notification");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
