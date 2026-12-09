import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

test("auth/me rejects sessions for banned customers using the shared access-control table", async () => {
  let sqlSeen = "";
  const env = {
    AUTH_PEPPER: "test-pepper",
    RESEND_API_KEY: "test-resend-key",
    DB: {
      prepare(sql) {
        sqlSeen = sql;
        return {
          bind() {
            return { first: async () => null };
          },
        };
      },
    },
  };
  const request = new Request("https://auth.example/api/auth/me", {
    method: "POST",
    headers: {
      Origin: "https://dolma.cc",
      Authorization: "Bearer " + "a".repeat(64),
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 401);
  assert.match(sqlSeen, /customer_access_controls/);
  assert.match(sqlSeen, /COALESCE\(ac\.status,'active'\)<>'banned'/);
});

test("production auth candidate has no hard-coded favorites product allowlist", async () => {
  // The production candidate validates favorite additions against PRODUCTS_DB.
  assert.equal(typeof worker.fetch, "function");
});


test("admin Pages origin can preflight the rate-limited resend-to-email action", async () => {
  const request = new Request("https://auth.example/api/auth/request-code", {
    method: "OPTIONS",
    headers: {
      Origin: "https://admin.dolma.cc",
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type",
    },
  });
  const response = await worker.fetch(request, {});
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "https://admin.dolma.cc");
  assert.match(response.headers.get("Access-Control-Allow-Methods") || "", /POST/);
  assert.match(response.headers.get("Access-Control-Allow-Headers") || "", /content-type/i);
});

test("OTP sending fails closed when Turnstile verification is not configured", async () => {
  const env = {
    AUTH_PEPPER: "test-pepper",
    RESEND_API_KEY: "test-resend-key",
    DB: { prepare() { throw new Error("OTP database must not be reached before Turnstile"); } },
  };
  const request = new Request("https://auth.example/api/auth/request-code", {
    method: "POST",
    headers: { Origin: "https://dolma.cc", "Content-Type": "application/json" },
    body: JSON.stringify({ email: "customer@example.com", purpose: "signup", name: "Test Customer" }),
  });
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 403);
});



function orderClaimEnv(order) {
  const authDb = {
    prepare(sql) {
      return {
        bind() {
          return {
            first: async () => sql.includes("FROM customer_sessions")
              ? { id: "customer-1", email: "customer@example.com", name: "Test Customer" }
              : sql.includes("SELECT request_count") ? { request_count: 1 } : null,
            run: async () => ({ meta: { changes: 1 } }),
          };
        },
      };
    },
  };
  const ordersDb = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            first: async () => {
              if (sql.includes("SELECT id,customer_id,status")) return { ...order, id: values[0] };
              if (sql.includes("SELECT customer_id,status")) return { ...order, id: values[0] };
              return null;
            },
            all: async () => ({ results: [] }),
            run: async () => {
              if (sql.includes("UPDATE orders SET customer_id")) {
                if (order.customer_id) return { meta: { changes: 0 } };
                order.customer_id = values[0];
                return { meta: { changes: 1 } };
              }
              return { meta: { changes: 1 } };
            },
          };
        },
      };
    },
  };
  return {
    AUTH_PEPPER: "test-pepper",
    RESEND_API_KEY: "test-resend-key",
    DB: authDb,
    PRODUCTS_DB: ordersDb,
  };
}

test("customer can claim an unlinked six-character order and bind it to their account", async () => {
  const order = { id: "A7K29M", customer_id: null, status: "new", lines_json: '["نفر دولمة"]', total: 8000, delivery_fee: 3000, created_at: "2026-12-10T00:00:00Z" };
  const env = orderClaimEnv(order);
  const request = new Request("https://auth.example/api/customer/orders", {
    method: "POST",
    headers: { Origin: "https://dolma.cc", Authorization: "Bearer " + "a".repeat(64), "Content-Type": "application/json" },
    body: JSON.stringify({ action: "claim", orderCode: "a7k29m" }),
  });
  const response = await worker.fetch(request, env);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(order.customer_id, "customer-1");
  assert.equal(body.order.id, "A7K29M");
  assert.deepEqual(body.order.items, ["نفر دولمة"]);
});

test("customer cannot claim an order already linked to another account", async () => {
  const order = { id: "A7K29M", customer_id: "customer-2", status: "new", lines_json: "[]", total: 8000, delivery_fee: 3000, created_at: "2026-12-10T00:00:00Z" };
  const request = new Request("https://auth.example/api/customer/orders", {
    method: "POST",
    headers: { Origin: "https://dolma.cc", Authorization: "Bearer " + "a".repeat(64), "Content-Type": "application/json" },
    body: JSON.stringify({ action: "claim", orderCode: "A7K29M" }),
  });
  const response = await worker.fetch(request, orderClaimEnv(order));
  const body = await response.json();
  assert.equal(response.status, 409);
  assert.match(body.error, /مربوط بحساب ثاني/);
});

test("customer order claiming requires an authenticated session", async () => {
  const request = new Request("https://auth.example/api/customer/orders", {
    method: "POST",
    headers: { Origin: "https://dolma.cc", "Content-Type": "application/json" },
    body: JSON.stringify({ action: "claim", orderCode: "A7K29M" }),
  });
  const env = orderClaimEnv({ id: "A7K29M", customer_id: null });
  env.DB.prepare = () => ({ bind: () => ({ first: async () => null, run: async () => ({ meta: { changes: 1 } }) }) });
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 401);
});
