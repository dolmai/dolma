import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify({ ok: true, result: body }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function runScheduled(env) {
  const pending = [];
  worker.scheduled({}, env, { waitUntil(promise) { pending.push(promise); } });
  await Promise.all(pending);
}

test("customer webhook sync never falls back to the admin bot when customer token is missing", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), body: options.body ? JSON.parse(options.body) : null });
    if (String(url).includes("/sendMessage")) return jsonResponse({ message_id: 1 });
    return jsonResponse(true);
  };

  try {
    await runScheduled({
      TELEGRAM_BOT_TOKEN: "admin-test-token",
      TELEGRAM_CHAT_ID: "12345",
      TELEGRAM_CUSTOMER_WEBHOOK_SECRET: "customer-secret",
    });

    assert.equal(calls.some((call) => call.url.includes("admin-test-token/setWebhook")), true);
    assert.equal(calls.some((call) => call.url.includes("admin-test-token/getWebhookInfo")), false);
    assert.equal(calls.some((call) => call.url.includes("customer-test-token")), false);

    const alert = calls.find((call) => call.url.includes("admin-test-token/sendMessage"));
    assert.match(alert.body.text, /customer_bot_token_missing/);
    assert.doesNotMatch(alert.body.text, /customer-secret|admin-test-token/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("customer webhook sync registers and verifies using only the customer bot token", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  let customerInfoCalls = 0;
  const target = "https://dolma-orders.bblaock.workers.dev/telegram/customer-webhook";

  globalThis.fetch = async (url, options = {}) => {
    const value = String(url);
    const body = options.body ? JSON.parse(options.body) : null;
    calls.push({ url: value, body });

    if (value.includes("/getWebhookInfo")) {
      if (value.includes("customer-test-token")) {
        customerInfoCalls += 1;
        return jsonResponse(customerInfoCalls === 1
          ? { url: "", allowed_updates: [], pending_update_count: 2 }
          : { url: target, allowed_updates: ["message", "callback_query"], pending_update_count: 0 });
      }
      return jsonResponse({ url: "https://dolma-orders.bblaock.workers.dev/telegram/webhook", allowed_updates: ["message"] });
    }

    if (value.includes("/setWebhook")) return jsonResponse(true);
    if (value.includes("/sendMessage")) return jsonResponse({ message_id: 2 });
    throw new Error("Unexpected Telegram API call");
  };

  try {
    await runScheduled({
      TELEGRAM_BOT_TOKEN: "admin-test-token",
      TELEGRAM_CHAT_ID: "12345",
      TELEGRAM_CUSTOMER_BOT_TOKEN: "customer-test-token",
      TELEGRAM_CUSTOMER_WEBHOOK_SECRET: "customer-secret",
    });

    const customerCalls = calls.filter((call) => call.url.includes("customer-test-token"));
    assert.equal(customerCalls.filter((call) => call.url.includes("/getWebhookInfo")).length, 2);
    const setCall = customerCalls.find((call) => call.url.includes("/setWebhook"));
    assert.ok(setCall);
    assert.equal(setCall.body.url, target);
    assert.equal(setCall.body.secret_token, "customer-secret");
    assert.deepEqual(setCall.body.allowed_updates, ["message", "callback_query"]);
    assert.equal(calls.some((call) => call.url.includes("admin-test-token/getWebhookInfo")), true);
    assert.equal(calls.some((call) => call.url.includes("admin-test-token/sendMessage")), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("customer webhook sync reports Telegram setWebhook rejection without leaking secrets", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    const value = String(url);
    const body = options.body ? JSON.parse(options.body) : null;
    calls.push({ url: value, body });
    if (value.includes("customer-test-token/getWebhookInfo")) {
      return jsonResponse({ url: "", allowed_updates: [], pending_update_count: 4 });
    }
    if (value.includes("customer-test-token/setWebhook")) {
      return new Response(JSON.stringify({
        ok: false, error_code: 400, description: "Bad Request: invalid webhook URL",
      }), { status: 400, headers: { "Content-Type": "application/json" } });
    }
    if (value.includes("admin-test-token/sendMessage")) return jsonResponse({ message_id: 3 });
    if (value.includes("admin-test-token/setWebhook")) return jsonResponse(true);
    throw new Error("Unexpected Telegram API call");
  };

  try {
    await runScheduled({
      TELEGRAM_BOT_TOKEN: "admin-test-token",
      TELEGRAM_CHAT_ID: "12345",
      TELEGRAM_CUSTOMER_BOT_TOKEN: "customer-test-token",
      TELEGRAM_CUSTOMER_WEBHOOK_SECRET: "customer-secret",
    });

    const alert = calls.find((call) => call.url.includes("admin-test-token/sendMessage"));
    assert.ok(alert);
    assert.match(alert.body.text, /set_webhook_failed/);
    assert.match(alert.body.text, /HTTP: 400/);
    assert.match(alert.body.text, /Telegram code: 400/);
    assert.match(alert.body.text, /invalid webhook URL/);
    assert.match(alert.body.text, /تحديثات معلقة: 4/);
    assert.doesNotMatch(alert.body.text, /customer-secret|customer-test-token|admin-test-token/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
