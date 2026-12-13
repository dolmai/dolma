import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

for (const title of ["📌 طلب جديد", "🆕 طلب جديد"]) {
  test(`Telegram admin can accept an order with heading: ${title}`, async () => {
    const updates = [];
    const db = {
      prepare(sql) {
        return {
          bind(...values) {
            return {
              run: async () => {
                updates.push({ sql, values });
                return { meta: { changes: 1 } };
              },
            };
          },
        };
      },
    };
    const telegramCalls = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url, options) => {
      telegramCalls.push({ url: String(url), body: JSON.parse(options.body) });
      return new Response(JSON.stringify({ ok: true, result: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    try {
      const request = new Request("https://orders.example/telegram/webhook", {
        method: "POST",
        headers: {
          "X-Telegram-Bot-Api-Secret-Token": "admin-secret",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          callback_query: {
            id: "callback-1",
            data: "accepted",
            from: { id: 123, first_name: "Admin" },
            message: {
              message_id: 987,
              chat: { id: 456 },
              text: title + "\\n\\n🔖 كود التتبع : QH5QWC",
            },
          },
        }),
      });
      const response = await worker.fetch(request, {
        TELEGRAM_WEBHOOK_SECRET: "admin-secret",
        TELEGRAM_ADMIN_IDS: "123",
        TELEGRAM_CHAT_ID: "456",
        TELEGRAM_BOT_TOKEN: "test-token",
        DB: db,
      });

      assert.equal(response.status, 200);
      assert.equal(updates.length, 1);
      assert.match(updates[0].sql, /UPDATE orders SET status = \?, updated_at = \? WHERE admin_chat_id = \? AND admin_message_id = \?/);
      assert.equal(updates[0].values[0], "accepted");
      assert.equal(updates[0].values[2], "456");
      assert.equal(updates[0].values[3], 987);
      assert.ok(telegramCalls.some(call => call.url.endsWith("/editMessageText")));
      const editCall = telegramCalls.find(call => call.url.endsWith("/editMessageText"));
      assert.match(editCall.body.text, /^✅ تم قبول الطلب/);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
}
