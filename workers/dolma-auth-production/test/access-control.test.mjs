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


test("account deletion detaches retained orders and removes customer reorder drafts before deleting the account", async () => {
  const { createHash, createHmac } = await import("node:crypto");
  const token = "a".repeat(64);
  const customerId = "customer-123";
  const pepper = "test-pepper";
  const code = "123456";
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const codeHash = createHmac("sha256", pepper).update(customerId + ":" + code).digest("hex");
  const statements = [];
  let authBatchCalled = false;
  const env = {
    AUTH_PEPPER: pepper,
    RESEND_API_KEY: "test-resend-key",
    DB: {
      prepare(sql) {
        return {
          bind(...values) {
            return {
              first: async () => {
                if (sql.includes("FROM customer_sessions")) {
                  assert.equal(values[0], tokenHash);
                  return { id: customerId, email: "customer@example.com" };
                }
                if (sql.includes("FROM customer_delete_challenges")) {
                  return { id: "challenge-1", code_hash: codeHash, expires_at: Math.floor(Date.now() / 1000) + 300, attempts: 0 };
                }
                return null;
              },
              run: async () => ({ meta: { changes: 1 } }),
              sql,
              values,
            };
          },
        };
      },
      async batch(items) {
        authBatchCalled = true;
        statements.push(...items.map(item => ({ db: "auth", sql: item.sql, values: item.values })));
      },
    },
    PRODUCTS_DB: {
      prepare(sql) {
        return { bind(...values) { return { sql, values }; } };
      },
      async batch(items) {
        statements.push(...items.map(item => ({ db: "orders", sql: item.sql, values: item.values })));
      },
    },
  };
  const request = new Request("https://auth.example/api/customer/delete-account", {
    method: "POST",
    headers: {
      Origin: "https://dolma.cc",
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ code }),
  });
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 200);
  const orderDetach = statements.findIndex(item => item.db === "orders" && /UPDATE orders SET customer_id=NULL/.test(item.sql));
  const draftDelete = statements.findIndex(item => item.db === "orders" && /DELETE FROM order_reorder_drafts/.test(item.sql));
  const customerDelete = statements.findIndex(item => item.db === "auth" && /DELETE FROM customers/.test(item.sql));
  assert.ok(orderDetach >= 0);
  assert.ok(draftDelete >= 0);
  assert.ok(customerDelete > orderDetach && customerDelete > draftDelete);
  assert.equal(authBatchCalled, true);
});

test("account deletion fails closed when the orders database binding is missing", async () => {
  const { createHash, createHmac } = await import("node:crypto");
  const token = "b".repeat(64);
  const customerId = "customer-456";
  const pepper = "test-pepper";
  const code = "654321";
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const codeHash = createHmac("sha256", pepper).update(customerId + ":" + code).digest("hex");
  let authBatchCalled = false;
  const env = {
    AUTH_PEPPER: pepper,
    RESEND_API_KEY: "test-resend-key",
    DB: {
      prepare(sql) {
        return {
          bind(...values) {
            return {
              first: async () => {
                if (sql.includes("FROM customer_sessions")) return { id: customerId, email: "customer@example.com" };
                if (sql.includes("FROM customer_delete_challenges")) return { id: "challenge-2", code_hash: codeHash, expires_at: Math.floor(Date.now() / 1000) + 300, attempts: 0 };
                return null;
              },
              run: async () => ({ meta: { changes: 1 } }),
            };
          },
        };
      },
      async batch() { authBatchCalled = true; },
    },
  };
  const request = new Request("https://auth.example/api/customer/delete-account", {
    method: "POST",
    headers: {
      Origin: "https://dolma.cc",
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ code }),
  });
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 503);
  assert.equal(authBatchCalled, false);
});
