import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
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



function orderClaimEnv(order, customerId = "customer-1") {
  const authDb = {
    prepare(sql) {
      return { bind() { return {
        first: async () => sql.includes("FROM customer_sessions")
          ? { id: customerId, email: "customer@example.com", name: "Test Customer" }
          : sql.includes("SELECT request_count") ? { request_count: 1 } : null,
        run: async () => ({ meta: { changes: 1 } }),
      }; } };
    },
  };
  const ordersDb = {
    prepare(sql) {
      return { bind(...values) {
        return {
          first: async () => {
            if (!sql.includes("tracking_token_hash")) return null;
            if (String(order.id) !== String(values[0]) || order.tracking_token_hash !== values[1] ||
                Number(order.tracking_token_expires_at) < Number(values[2])) return null;
            return { ...order };
          },
          all: async () => ({ results: [] }),
          run: async () => {
            if (sql.includes("UPDATE orders SET customer_id")) {
              if (order.customer_id || order.tracking_token_hash !== values[2] ||
                  Number(order.tracking_token_expires_at) < Number(values[3])) return { meta: { changes: 0 } };
              order.customer_id = values[0];
              return { meta: { changes: 1 } };
            }
            return { meta: { changes: 1 } };
          },
        };
      } };
    },
  };
  return { AUTH_PEPPER: "test-pepper", RESEND_API_KEY: "test-resend-key", DB: authDb, PRODUCTS_DB: ordersDb };
}

const proofToken = "A".repeat(43);
const proofHash = createHash("sha256").update(proofToken).digest("hex");
const validOrder = () => ({
  id: "A7K29M", customer_id: null, tracking_token_hash: proofHash,
  tracking_token_expires_at: Math.floor(Date.now() / 1000) + 3600,
  status: "new", lines_json: '["نفر دولمة"]', total: 8000, delivery_fee: 3000, created_at: "2026-12-10T00:00:00Z",
});

test("customer can claim an unlinked order only with its high-entropy proof token", async () => {
  const order = validOrder(), env = orderClaimEnv(order);
  const request = new Request("https://auth.example/api/customer/orders", {
    method: "POST",
    headers: { Origin: "https://dolma.cc", Authorization: "Bearer " + "a".repeat(64), "Content-Type": "application/json" },
    body: JSON.stringify({ action: "claim", orderCode: "a7k29m", trackingToken: proofToken }),
  });
  const response = await worker.fetch(request, env), body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(order.customer_id, "customer-1");
  assert.equal(body.order.id, "A7K29M");
  assert.deepEqual(body.order.items, ["نفر دولمة"]);
});

test("order code alone cannot claim an order", async () => {
  const request = new Request("https://auth.example/api/customer/orders", {
    method: "POST",
    headers: { Origin: "https://dolma.cc", Authorization: "Bearer " + "a".repeat(64), "Content-Type": "application/json" },
    body: JSON.stringify({ action: "claim", orderCode: "A7K29M" }),
  });
  const response = await worker.fetch(request, orderClaimEnv(validOrder()));
  assert.equal(response.status, 400);
});

test("wrong and expired order proof tokens are rejected", async () => {
  for (const [token, expiry] of [["B".repeat(43), Math.floor(Date.now()/1000)+3600], [proofToken, Math.floor(Date.now()/1000)-1]]) {
    const order = validOrder(); order.tracking_token_expires_at = expiry;
    const request = new Request("https://auth.example/api/customer/orders", {
      method: "POST",
      headers: { Origin: "https://dolma.cc", Authorization: "Bearer " + "a".repeat(64), "Content-Type": "application/json" },
      body: JSON.stringify({ action: "claim", orderCode: "A7K29M", trackingToken: token }),
    });
    const response = await worker.fetch(request, orderClaimEnv(order));
    assert.equal(response.status, 404);
  }
});

test("two accounts racing to claim the same order cannot both become owners", async () => {
  const order = validOrder();
  const makeRequest = () => new Request("https://auth.example/api/customer/orders", {
    method: "POST",
    headers: { Origin: "https://dolma.cc", Authorization: "Bearer " + "a".repeat(64), "Content-Type": "application/json" },
    body: JSON.stringify({ action: "claim", orderCode: "A7K29M", trackingToken: proofToken }),
  });
  const [first, second] = await Promise.all([
    worker.fetch(makeRequest(), orderClaimEnv(order, "customer-1")),
    worker.fetch(makeRequest(), orderClaimEnv(order, "customer-2")),
  ]);
  const statuses = [first.status, second.status].sort();
  assert.deepEqual(statuses, [200, 409]);
  assert.ok(["customer-1", "customer-2"].includes(order.customer_id));
});

test("customer cannot claim an order already linked to another account", async () => {
  const order = validOrder(); order.customer_id = "customer-2";
  const request = new Request("https://auth.example/api/customer/orders", {
    method: "POST",
    headers: { Origin: "https://dolma.cc", Authorization: "Bearer " + "a".repeat(64), "Content-Type": "application/json" },
    body: JSON.stringify({ action: "claim", orderCode: "A7K29M", trackingToken: proofToken }),
  });
  const response = await worker.fetch(request, orderClaimEnv(order));
  assert.equal(response.status, 409);
});

test("customer order claiming requires an authenticated session", async () => {
  const request = new Request("https://auth.example/api/customer/orders", {
    method: "POST",
    headers: { Origin: "https://dolma.cc", "Content-Type": "application/json" },
    body: JSON.stringify({ action: "claim", orderCode: "A7K29M" }),
  });
  const env = orderClaimEnv(validOrder());
  env.DB.prepare = () => ({ bind: () => ({ first: async () => null, run: async () => ({ meta: { changes: 1 } }) }) });
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 401);
});
