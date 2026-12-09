import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

const previewOrigin = "https://feature-account-linked-orders-preview.dollma.pages.dev";
const token = "a".repeat(64);
const customerId = "b".repeat(32);

function createDatabase() {
  const savedOrders = [];
  const orderLookup = [];
  const product = {
    product_id: "dolma-0",
    name: "نفر دولمة",
    detail: "يكفي لشخص",
    price: 5000,
  };

  return {
    savedOrders,
    orderLookup,
    prepare(sql) {
      return {
        bind(...values) {
          return {
            first: async () => {
              if (sql.includes("SELECT p.product_id")) return product;
              if (sql.includes("SELECT count FROM customer_rate")) return null;
              return null;
            },
            all: async () => {
              if (sql.includes("FROM orders WHERE customer_id = ?")) {
                orderLookup.push(values[0]);
              }
              return { results: [] };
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

async function withAuthStub(run) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), "https://auth.example/api/auth/me");
    assert.equal(options.method, "POST");
    assert.equal(options.headers.Authorization, "Bearer " + token);
    assert.equal(options.headers.Origin, previewOrigin);
    return new Response(JSON.stringify({
      customer: { id: customerId, name: "Test Customer", email: "test@example.com" },
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("POST /order rejects checkout without an account session", async () => {
  const response = await worker.fetch(new Request("https://orders.example/order", {
    method: "POST",
    headers: { Origin: previewOrigin, "Content-Type": "application/json" },
    body: "{}",
  }), {
    PREVIEW_ONLY: "true",
    AUTH_API: "https://auth.example",
    DB: createDatabase(),
  });

  assert.equal(response.status, 401);
});

test("POST /order stores the verified customer_id in the isolated preview database", async () => {
  await withAuthStub(async () => {
    const db = createDatabase();
    const request = new Request("https://orders.example/order", {
      method: "POST",
      headers: {
        Origin: previewOrigin,
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify({
        customer: {
          name: "Test Customer",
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
      AUTH_API: "https://auth.example",
      DB: db,
    });
    const result = await response.json();

    assert.equal(response.status, 200);
    assert.equal(result.ok, true);
    assert.match(result.orderId, /^PREVIEW-/);
    assert.equal(result.customerLink, null);
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), previewOrigin);
    assert.equal(db.savedOrders.length, 1);
    assert.equal(db.savedOrders[0][1], customerId);
    assert.equal(db.savedOrders[0][2], "Test Customer");
    assert.equal(db.savedOrders[0][3], "07700000000");
    assert.equal(db.savedOrders[0][7], 10000);
    assert.equal(db.savedOrders[0][8], 3000);
    assert.equal(db.savedOrders[0][9], 13000);
  });
});

test("GET /customer/orders returns only records linked to the authenticated account", async () => {
  await withAuthStub(async () => {
    const db = createDatabase();
    const request = new Request("https://orders.example/customer/orders", {
      method: "GET",
      headers: {
        Origin: previewOrigin,
        Authorization: "Bearer " + token,
      },
    });

    const response = await worker.fetch(request, {
      PREVIEW_ONLY: "true",
      AUTH_API: "https://auth.example",
      DB: db,
    });
    const result = await response.json();

    assert.equal(response.status, 200);
    assert.equal(result.ok, true);
    assert.deepEqual(db.orderLookup, [customerId]);
  });
});

test("preview order API rejects origins outside the isolated Pages project", async () => {
  const response = await worker.fetch(new Request("https://orders.example/order", {
    method: "POST",
    headers: {
      Origin: "https://attacker.example",
      "Content-Type": "application/json",
    },
    body: "{}",
  }), {
    PREVIEW_ONLY: "true",
    AUTH_API: "https://auth.example",
    DB: createDatabase(),
  });

  assert.equal(response.status, 403);
});
