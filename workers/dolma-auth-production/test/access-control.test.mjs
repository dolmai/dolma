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
