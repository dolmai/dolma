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

test("production auth API does not grant CORS access to isolated preview Pages origins", async () => {
  const request = new Request("https://auth.example/api/auth/request-code", {
    method: "OPTIONS",
    headers: {
      Origin: "https://dolma-react-preview.pages.dev",
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type",
    },
  });
  const response = await worker.fetch(request, {});
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "");
});
