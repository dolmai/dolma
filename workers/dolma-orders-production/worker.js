const ALLOWED_ORIGINS = new Set([
  "https://dolmai.github.io",
  "https://dollma.pages.dev",
  "https://feature-admin-inbox-miniapp.dollma.pages.dev",
  "https://dolma.cc",
  "https://www.dolma.cc"
]);
const isAllowedOrigin = (origin) => {
  if (ALLOWED_ORIGINS.has(origin)) return true;
  try {
    const parsed = new URL(origin);
    return parsed.protocol === "https:" &&
      (parsed.hostname === "dolma-react-preview.pages.dev" ||
       parsed.hostname.endsWith(".dolma-react-preview.pages.dev"));
  } catch {
    return false;
  }
};



const STATUS_LABELS = {
  new: "🆕 طلب جديد",
  accepted: "✅ تم قبول الطلب",
  rejected: "❌ تم رفض الطلب",
  preparing: "👨‍🍳 قيد التحضير",
  ready: "🚚 جاهز للتوصيل",
  delivered: "📦 تم التسليم"
};

const ALLOWED_TRANSITIONS = {
  new: ["accepted", "rejected"],
  accepted: ["preparing", "rejected"],
  preparing: ["ready", "rejected"],
  ready: ["delivered"],
  delivered: [],
  rejected: []
};

const TERMINAL = new Set(["delivered", "rejected"]);

const ORDER_KEYBOARD = {
  inline_keyboard: [
    [
      { text: "قبول الطلب", callback_data: "accepted" },
      { text: "رفض الطلب", callback_data: "rejected" }
    ],
    [
      { text: "قيد التحضير", callback_data: "preparing" },
      { text: "جاهز للتوصيل", callback_data: "ready" }
    ],
    [{ text: "تم التسليم", callback_data: "delivered" }]
  ]
};

async function verifyTurnstile(token, request, env) {
  if (!env.TURNSTILE_SECRET || typeof token !== "string" || !token || token.length > 2048) return false;
  const form = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) form.set("remoteip", ip);
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: form
    });
    if (!response.ok) return false;
    const result = await response.json();
    const previewOnly = env.PREVIEW_ONLY === true || env.PREVIEW_ONLY === "true";
    const validHostname = result.hostname === "dolma.cc" || result.hostname === "www.dolma.cc" ||
      (previewOnly && (result.hostname === "dolma-react-preview.pages.dev" ||
        result.hostname.endsWith(".dolma-react-preview.pages.dev")));
    return result.success === true && result.action === "checkout" && validHostname;
  } catch { return false; }
}

function money(value) {
  return value.toLocaleString("en-US");
}

function jsonResponse(data, status, origin) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Vary": "Origin",
    "Cache-Control": "no-store"
  };

  if (isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, Accept";
  }

  return new Response(JSON.stringify(data), { status, headers });
}

function formatOrderMessage(order) {
  const lines = [
    "📌 طلب جديد",
    "",
    `🔖 كود التتبع : ${order.code}`,
    "",
    "👤 معلومات العميل",
    `الاسم: ${order.name}`,
    `الهاتف: ${order.phone}`,
    "",
    "📍 التوصيل",
    `العنوان: ${order.address}`,
    `المنطقة: ${order.area || "غير محددة"}`,
    "________________",
    "🧾 تفاصيل الطلب"
  ];

  for (const line of order.lines) {
    lines.push(`• ${line}`);
  }

  if (order.note) {
    lines.push("", "📝 ملاحظة الزبون", order.note);
  }

  lines.push("________________");
  lines.push(`المجموع الفرعي: ${money(order.subtotal)} د.ع`);
  lines.push(`أجور التوصيل: ${money(order.deliveryFee)} د.ع`);
  lines.push(`*الإجمالي: ${money(order.total)} د.ع*`);

  return lines.join("\n");
}

async function telegram(env, method, payload, token) {
  const botTokenValue = token || env.TELEGRAM_BOT_TOKEN;

  if (!botTokenValue) {
    return { ok: false, status: 0, errorCode: null,
             description: "missing_bot_token", data: null };
  }

  const response = await fetch(
    `https://api.telegram.org/bot${botTokenValue}/${method}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }
  );

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  return {
    ok: response.ok && Boolean(data && data.ok === true),
    status: response.status,
    errorCode: data && typeof data.error_code === "number" ? data.error_code : null,
    description: data && typeof data.description === "string" ? data.description : null,
    data
  };
}

async function telegramGet(env, method, token) {
  const botTokenValue = token || env.TELEGRAM_BOT_TOKEN;

  if (!botTokenValue) {
    return { ok: false, status: 0, errorCode: null,
             description: "missing_bot_token", result: null };
  }

  const response = await fetch(
    `https://api.telegram.org/bot${botTokenValue}/${method}`,
    { method: "GET" }
  );

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  return {
    ok: response.ok && Boolean(data && data.ok === true),
    status: response.status,
    errorCode: data && typeof data.error_code === "number" ? data.error_code : null,
    description: data && typeof data.description === "string" ? data.description : null,
    result: data && data.result ? data.result : null
  };
}

function detectStatus(text) {
  if (typeof text !== "string") {
    return null;
  }

  const firstLine = text.split("\n", 1)[0].trim();

  // Older admin notifications were sent with "📌 طلب جديد".
  // Keep accepting that persisted Telegram message format.
  if (firstLine === "📌 طلب جديد") {
    return "new";
  }

  for (const key of Object.keys(STATUS_LABELS)) {
    if (firstLine === STATUS_LABELS[key]) {
      return key;
    }
  }

  return null;
}

function baghdadStamp() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Baghdad",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date());

  const get = (type) => {
    const part = parts.find((item) => item.type === type);
    return part ? part.value : "";
  };

  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
}

function applyStatus(text, statusKey, actorName) {
  const lines = text.split("\n");
  lines[0] = STATUS_LABELS[statusKey];

  while (lines.length > 1 && lines[lines.length - 1].startsWith("🕒")) {
    lines.pop();
  }

  while (lines.length > 1 && lines[lines.length - 1] === "") {
    lines.pop();
  }

  lines.push("");
  lines.push(`🕒 آخر تحديث: ${actorName} — ${baghdadStamp()}`);

  return lines.join("\n");
}

function adminKeyboardFor(statusKey) {
  if (statusKey === "rejected") {
    return {
      inline_keyboard: [
        [{ text: "↩ إعادة فتح الطلب", callback_data: "reopen" }],
        [{ text: "✉ إرسال رسالة للزبون", callback_data: "msg" }]
      ]
    };
  }

  if (TERMINAL.has(statusKey)) {
    return { inline_keyboard: [] };
  }

  const labels = {
    accepted: "قبول الطلب",
    rejected: "رفض الطلب",
    preparing: "قيد التحضير",
    ready: "جاهز للتوصيل",
    delivered: "تم التسليم"
  };

  const mark = (key) => (key === statusKey ? "✓ " : "") + labels[key];

  return {
    inline_keyboard: [
      [
        { text: mark("accepted"), callback_data: "accepted" },
        { text: mark("rejected"), callback_data: "rejected" }
      ],
      [
        { text: mark("preparing"), callback_data: "preparing" },
        { text: mark("ready"), callback_data: "ready" }
      ],
      [{ text: mark("delivered"), callback_data: "delivered" }]
    ]
  };
}

function keyboardFor(statusKey) {
  return TERMINAL.has(statusKey)
    ? { inline_keyboard: [] }
    : ORDER_KEYBOARD;
}

async function handleTelegramWebhook(request, env) {
  const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
  if (!env.TELEGRAM_WEBHOOK_SECRET || secret !== env.TELEGRAM_WEBHOOK_SECRET) {
    return new Response("Forbidden", { status: 403 });
  }

  let update;
  try {
    update = await request.json();
  } catch {
    return new Response("Bad Request", { status: 400 });
  }

  const query = update && update.callback_query;
  if (!query) {
    const adminMessage = update && update.message;
    if (adminMessage) {
      if (adminMessage.reply_to_message) {
        await handleAdminMessage(env, adminMessage);
      } else {
        await handleAdminCommand(env, adminMessage);
      }
    }
    return new Response("ok", { status: 200 });
  }

  let answerAttempted = false;
  let answerSucceeded = false;

  const answer = async (text, alert = false) => {
    if (answerAttempted) {
      return answerSucceeded;
    }

    answerAttempted = true;

    try {
      const result = await telegram(env, "answerCallbackQuery", {
        callback_query_id: query.id,
        text,
        show_alert: alert
      });

      if (result.ok) {
        answerSucceeded = true;
        return true;
      }

      console.error("answerCallbackQuery rejected", JSON.stringify({
        callbackId: query.id,
        httpStatus: result.status,
        errorCode: result.errorCode,
        description: result.description
      }));

      return false;
    } catch (error) {
      console.error("answerCallbackQuery threw", JSON.stringify({
        callbackId: query.id,
        errorName: (error && error.name) || "Error"
      }));

      return false;
    }
  };

  try {
    const rawAdminIds = String(env.TELEGRAM_ADMIN_IDS || "").trim();
    const adminIds = rawAdminIds
      ? rawAdminIds.split(",").map((value) => value.trim()).filter(Boolean)
      : [];

    const adminConfigValid =
      adminIds.length > 0 && adminIds.every((value) => /^[1-9]\d*$/.test(value));

    if (!adminConfigValid) {
      console.error("TELEGRAM_ADMIN_IDS is missing or malformed");
      await answer("إعدادات المشرفين غير صالحة", true);
      return new Response("ok", { status: 200 });
    }

    if (!adminIds.includes(String((query.from && query.from.id) || ""))) {
      await answer("غير مصرح لك بإدارة الطلبات", true);
      return new Response("ok", { status: 200 });
    }

    const message = query.message;
    const chatId = message && message.chat && message.chat.id;

    if (!message || String(chatId) !== String(env.TELEGRAM_CHAT_ID)) {
      await answer("محادثة غير مصرح بها", true);
      return new Response("ok", { status: 200 });
    }

    const target = query.data;

    if (target === "alist") {
      const menu = await buildAdminOrdersMenu(env, String(chatId));
      const edit = await telegram(env, "editMessageText", {
        chat_id: chatId, message_id: message.message_id,
        text: menu.text, reply_markup: menu.reply_markup,
        disable_web_page_preview: true
      });
      await answer(edit.ok ? "تم تحديث قائمة الطلبات" : "تعذر تحديث القائمة", !edit.ok);
      return new Response("ok", { status: 200 });
    }

    if (typeof target === "string" && target.indexOf("aord:") === 0) {
      const orderId = target.slice(5);
      const order = await getAdminOrder(env, String(chatId), orderId);
      if (!order) {
        await answer("الطلب غير موجود", true);
        return new Response("ok", { status: 200 });
      }
      const edit = await telegram(env, "editMessageText", {
        chat_id: chatId, message_id: message.message_id,
        text: renderAdminOrder(order),
        reply_markup: adminOrderKeyboard(order),
        disable_web_page_preview: true
      });
      if (edit.ok) {
        await env.DB.prepare("UPDATE orders SET admin_message_id = ? WHERE id = ? AND admin_chat_id = ?")
          .bind(message.message_id, order.id, String(chatId)).run();
      }
      await answer(edit.ok ? "" : "تعذر عرض تفاصيل الطلب", !edit.ok);
      return new Response("ok", { status: 200 });
    }

    if (typeof target === "string" && target.indexOf("ast:") === 0) {
      const parts = target.split(":");
      const orderId = parts[1] || "";
      const nextStatus = parts[2] || "";
      const order = await getAdminOrder(env, String(chatId), orderId);
      if (!order || !Object.prototype.hasOwnProperty.call(STATUS_LABELS, nextStatus)) {
        await answer("الطلب أو الحالة غير صالحة", true);
        return new Response("ok", { status: 200 });
      }
      const allowed = ALLOWED_TRANSITIONS[String(order.status)] || [];
      const reopening = order.status === "rejected" && nextStatus === "new";
      if (!allowed.includes(nextStatus) && !reopening) {
        await answer("ما يصير هذا الانتقال من الحالة الحالية", true);
        return new Response("ok", { status: 200 });
      }
      const saved = await env.DB.prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ? AND admin_chat_id = ? AND status = ?")
        .bind(nextStatus, isoNow(), order.id, String(chatId), order.status).run();
      if (!saved.meta || saved.meta.changes !== 1) {
        await answer("تغيّرت حالة الطلب قبل لحظات. افتح الطلب من جديد.", true);
        return new Response("ok", { status: 200 });
      }
      const updated = await getAdminOrder(env, String(chatId), orderId);
      const customerNotified = await syncCustomerOrderStatus(env, updated);
      const edit = await telegram(env, "editMessageText", {
        chat_id: chatId, message_id: message.message_id,
        text: renderAdminOrder(updated),
        reply_markup: adminOrderKeyboard(updated),
        disable_web_page_preview: true
      });
      if (edit.ok) {
        await env.DB.prepare("UPDATE orders SET admin_message_id = ? WHERE id = ? AND admin_chat_id = ?")
          .bind(message.message_id, updated.id, String(chatId)).run();
      }
      const note = customerNotified ? "تم تحديث حالة الطلب وإشعار الزبون" :
        (updated.customer_chat_id ? "تم حفظ الحالة، لكن تعذر إرسال التحديث للزبون" : "تم حفظ الحالة؛ الزبون لم يربط طلبه ببوت المتابعة بعد");
      await answer(note, !customerNotified);
      return new Response("ok", { status: 200 });
    }

    if (target === "reopen") {
      let order = null;

      try {
        order = await env.DB.prepare("SELECT id, status FROM orders WHERE admin_chat_id = ? AND admin_message_id = ?")
          .bind(String(chatId), message.message_id)
          .first();
      } catch {
        order = null;
      }

      if (!order) {
        await answer("الطلب غير متاح", true);
        return new Response("ok", { status: 200 });
      }

      if (order.status !== "rejected") {
        await answer("الطلب ليس مرفوضاً", true);
        return new Response("ok", { status: 200 });
      }

      try {
        await env.DB.prepare("UPDATE orders SET status = 'new', updated_at = ? WHERE id = ? AND status = 'rejected'")
          .bind(isoNow(), order.id)
          .run();
      } catch (error) {
        console.error("order reopen failed", JSON.stringify({
          errorName: (error && error.name) || "Error"
        }));
      }

      const actor = [query.from.first_name, query.from.last_name].filter(Boolean).join(" ") || "مشرف";
      const reopenedText = applyStatus(message.text, "new", actor);

      const edit = await telegram(env, "editMessageText", {
        chat_id: chatId,
        message_id: message.message_id,
        text: reopenedText,
        reply_markup: adminKeyboardFor("new"),
        disable_web_page_preview: true
      });

      if (!edit.ok) {
        console.error("order reopen edit failed", JSON.stringify({
          httpStatus: edit.status,
          errorCode: edit.errorCode,
          description: edit.description
        }));

        const fallback = await telegram(env, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ تم إعادة فتح الطلب في قاعدة البيانات، لكن تعذر تحديث الرسالة الأصلية.\nاستخدم الأزرار في هذه الرسالة.\n\n" + reopenedText,
          reply_markup: adminKeyboardFor("new"),
          disable_web_page_preview: true
        });

        if (fallback.ok && fallback.data && fallback.data.result) {
          try {
            await env.DB.prepare("UPDATE orders SET admin_message_id = ? WHERE id = ?")
              .bind(fallback.data.result.message_id, order.id)
              .run();
          } catch {
            // pointer update is best-effort
          }
        }

        await answer("تم إعادة الفتح، لكن تعذر تحديث الرسالة الأصلية", true);
        return new Response("ok", { status: 200 });
      }

      await answer("تم إعادة فتح الطلب");
      return new Response("ok", { status: 200 });
    }

    if (target === "msg") {
      let row = null;

      try {
        row = await env.DB.prepare("SELECT o.id AS order_id, c.id AS conversation_id FROM orders o LEFT JOIN conversations c ON c.customer_chat_id = o.customer_chat_id WHERE o.admin_chat_id = ? AND o.admin_message_id = ?")
          .bind(String(chatId), message.message_id)
          .first();
      } catch {
        row = null;
      }

      if (!row || !row.conversation_id) {
        await answer("لا توجد محادثة لهذا الزبون", true);
        return new Response("ok", { status: 200 });
      }

      const prompt = await telegram(env, "sendMessage", {
        chat_id: chatId,
        text: "✉ اكتب رسالتك للزبون كرد (Reply) على هذه الرسالة.\nالطلب: " + row.order_id,
        disable_web_page_preview: true
      });

      if (prompt.ok && prompt.data && prompt.data.result) {
        try {
          await env.DB.prepare("INSERT INTO messages (conversation_id, direction, sender_type, sender_id, body, kind, telegram_message_id, created_at) VALUES (?, 'out', 'system', ?, ?, 'text', ?, ?)")
            .bind(row.conversation_id, String(chatId), "prompt", prompt.data.result.message_id, isoNow())
            .run();
        } catch {
          // mapping is best-effort
        }
      }

      await answer("أرسل رسالتك كرد على الرسالة الجديدة");
      return new Response("ok", { status: 200 });
    }

    if (!Object.prototype.hasOwnProperty.call(STATUS_LABELS, target)) {
      await answer("إجراء غير معروف", true);
      return new Response("ok", { status: 200 });
    }

    const current = detectStatus(message.text);

    if (!current) {
      await answer("تعذر تحديد حالة الطلب — لم يتم التعديل", true);
      return new Response("ok", { status: 200 });
    }

    const allowed = ALLOWED_TRANSITIONS[current] || [];

    if (!allowed.includes(target)) {
      const reason = TERMINAL.has(current)
        ? "الطلب في حالة نهائية ولا يمكن تعديله"
        : current === target
          ? "الطلب بالفعل في هذه الحالة"
          : "لا يمكن الانتقال إلى هذه الحالة من الوضع الحالي";

      await answer(reason, true);
      return new Response("ok", { status: 200 });
    }

    await answer("جارٍ تحديث الحالة…");

    const actorName =
      [query.from.first_name, query.from.last_name].filter(Boolean).join(" ") ||
      "مشرف";

    const edit = await telegram(env, "editMessageText", {
      chat_id: chatId,
      message_id: message.message_id,
      text: applyStatus(message.text, target, actorName),
      reply_markup: adminKeyboardFor(target),
      disable_web_page_preview: true
    });

    if (!edit.ok) {
      console.error("editMessageText failed", JSON.stringify({
        fromStatus: current,
        toStatus: target,
        httpStatus: edit.status,
        errorCode: edit.errorCode,
        description: edit.description
      }));
    }

    if (edit.ok && dbReady(env)) {
      try {
        await env.DB.prepare("UPDATE orders SET status = ?, updated_at = ? WHERE admin_chat_id = ? AND admin_message_id = ?")
          .bind(target, isoNow(), String(chatId), message.message_id)
          .run();
      } catch (error) {
        console.error("order status persist failed", JSON.stringify({
          errorName: (error && error.name) || "Error"
        }));
      }
    }

    return new Response("ok", { status: 200 });
  } catch (error) {
    console.error("callback handling failed", JSON.stringify({
      callbackId: query.id,
      errorName: (error && error.name) || "Error",
      answerAttempted,
      answerSucceeded
    }));

    await answer("حدث خطأ غير متوقع");

    return new Response("ok", { status: 200 });
  }
}

async function handleWebhookInfo(request, env) {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const provided = request.headers.get("X-Admin-Token");

  if (!env.TELEGRAM_WEBHOOK_SECRET || !provided || provided !== env.TELEGRAM_WEBHOOK_SECRET) {
    return new Response("Forbidden", { status: 403 });
  }

  if (!env.TELEGRAM_BOT_TOKEN) {
    return new Response("Service not configured", { status: 500 });
  }

  const jsonHeaders = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  };

  try {
    const info = await telegramGet(env, "getWebhookInfo");

    if (!info.ok || !info.result) {
      console.error("getWebhookInfo failed", JSON.stringify({
        httpStatus: info.status,
        errorCode: info.errorCode,
        description: info.description
      }));

      return new Response(
        JSON.stringify({ ok: false, error: "Telegram request failed" }),
        { status: 502, headers: jsonHeaders }
      );
    }

    const result = info.result;

    return new Response(
      JSON.stringify({
        ok: true,
        webhook: {
          url: typeof result.url === "string" ? result.url : "",
          pending_update_count: Number.isInteger(result.pending_update_count)
            ? result.pending_update_count
            : 0,
          last_error_message: typeof result.last_error_message === "string"
            ? result.last_error_message
            : null,
          has_custom_certificate: Boolean(result.has_custom_certificate)
        }
      }),
      { status: 200, headers: jsonHeaders }
    );
  } catch (error) {
    console.error("getWebhookInfo threw", JSON.stringify({
      errorName: (error && error.name) || "Error"
    }));

    return new Response(
      JSON.stringify({ ok: false, error: "Telegram request failed" }),
      { status: 502, headers: jsonHeaders }
    );
  }
}

const WEBHOOK_TARGET = "https://dolma-orders.bblaock.workers.dev/telegram/webhook";

async function notify(env, notes) {
  try {
    await telegram(env, "sendMessage", {
      chat_id: env.TELEGRAM_CHAT_ID,
      text: ["🔧 تشخيص الويبهوك", ...notes].join("\n"),
      disable_web_page_preview: true
    });
  } catch {
    // diagnostics must never break the run
  }
}

async function handleScheduled(env) {
  const notes = [];

  const info = await telegramGet(env, "getWebhookInfo");

  if (!info.ok || !info.result) {
    notes.push(`getWebhookInfo: فشل (${info.errorCode || "-"}) ${info.description || ""}`.trim());
    await notify(env, notes);
    return;
  }

  const current = typeof info.result.url === "string" ? info.result.url : "";
  notes.push(`الحالة السابقة: ${current || "لا يوجد ويبهوك"}`);

  if (current !== "" && current !== WEBHOOK_TARGET) {
    notes.push("يوجد ويبهوك مختلف — لم يتم الاستبدال");
    await notify(env, notes);
    return;
  }

  if (!env.TELEGRAM_WEBHOOK_SECRET) {
    notes.push("TELEGRAM_WEBHOOK_SECRET غير موجود");
    await notify(env, notes);
    return;
  }

  const set = await telegram(env, "setWebhook", {
    url: WEBHOOK_TARGET,
    secret_token: env.TELEGRAM_WEBHOOK_SECRET,
    allowed_updates: ["callback_query"]
  });

  notes.push(
    set.ok
      ? "setWebhook: نجح"
      : `setWebhook: فشل (${set.errorCode || "-"}) ${set.description || ""}`.trim()
  );

  const verify = await telegramGet(env, "getWebhookInfo");
  const verifiedUrl =
    verify.ok && verify.result && typeof verify.result.url === "string"
      ? verify.result.url
      : "";

  notes.push(`التحقق: ${verifiedUrl === WEBHOOK_TARGET ? "مطابق" : "غير مطابق"}`);
  notes.push(`الرابط الحالي: ${verifiedUrl || "لا يوجد"}`);

  await notify(env, notes);
}

const ORDER_RATE_LIMIT = 5;
const ORDER_RATE_WINDOW_MS = 10 * 60 * 1000;
const ORDER_DUPLICATE_WINDOW_MS = 60 * 1000;
const ORDER_MAX_BODY_BYTES = 8192;

async function bumpRateKey(env, key, windowMs) {
  if (!dbReady(env)) return 1;

  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const cutoffIso = new Date(now - windowMs).toISOString();

  try {
    const row = await env.DB.prepare(
      "INSERT INTO customer_rate (chat_id, window_start, count) VALUES (?, ?, 1) ON CONFLICT(chat_id) DO UPDATE SET count = CASE WHEN customer_rate.window_start < ? THEN 1 ELSE customer_rate.count + 1 END, window_start = CASE WHEN customer_rate.window_start < ? THEN ? ELSE customer_rate.window_start END RETURNING count"
    ).bind(key, nowIso, cutoffIso, cutoffIso, nowIso).first();

    return row && typeof row.count === "number" ? row.count : 1;
  } catch {
    return 1;
  }
}

async function sha256Hex(input) {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);

  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function clearRateKey(env, key) {
  if (!dbReady(env) || !key) return;

  try {
    await env.DB.prepare("DELETE FROM customer_rate WHERE chat_id = ?").bind(key).run();
  } catch {
    // releasing the fingerprint is best-effort
  }
}

async function resolveAccountCustomer(request, env) {
  const authorization = request.headers.get("Authorization") || "";
  const match = authorization.match(/^Bearer\s+([a-f0-9]{64})$/i);
  if (!match || !env.AUTH_DB) return null;
  try {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(match[1]));
    const tokenHash = [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("");
    const customer = await env.AUTH_DB.prepare(
      "SELECT c.id FROM customer_sessions s JOIN customers c ON c.id=s.customer_id LEFT JOIN customer_access_controls ac ON ac.customer_id=c.id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND COALESCE(ac.status,'active')<>'banned'"
    ).bind(tokenHash, Math.floor(Date.now() / 1000)).first();
    return customer && typeof customer.id === "string" ? customer.id : null;
  } catch (error) {
    console.error("customer session verification failed", JSON.stringify({ errorName: (error && error.name) || "Error" }));
    return null;
  }
}

async function resolveOrderCustomer(request, env) {
  const authorization = request.headers.get("Authorization") || "";
  if (!authorization) return { customerId: null, authenticated: false };
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!/^[a-f0-9]{64}$/i.test(token)) return { error: "جلسة الحساب غير صالحة. سجّل دخولك من جديد.", status: 401 };
  if (!env.AUTH_DB) return { error: "خدمة ربط الحساب غير متاحة حالياً.", status: 503 };
  try {
    const tokenHash = await sha256Hex(token);
    const customer = await env.AUTH_DB.prepare(
      "SELECT c.id FROM customer_sessions s JOIN customers c ON c.id=s.customer_id " +
      "LEFT JOIN customer_access_controls ac ON ac.customer_id=c.id " +
      "WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? " +
      "AND COALESCE(ac.status,'active')<>'banned'"
    ).bind(tokenHash, Math.floor(Date.now() / 1000)).first();
    if (!customer || !customer.id) return { error: "انتهت جلسة حسابك. سجّل دخولك مرة ثانية.", status: 401 };
    return { customerId: String(customer.id), authenticated: true };
  } catch (error) {
    console.error("order customer authentication failed", JSON.stringify({ errorName: (error && error.name) || "Error" }));
    return { error: "تعذر التحقق من جلسة الحساب حالياً.", status: 503 };
  }
}

async function handleCustomerOrderClaim(request, env, origin) {
  if (request.method !== "POST") return jsonResponse({ ok: false, error: "Method not allowed" }, 405, origin);
  if (!isAllowedOrigin(origin)) return jsonResponse({ ok: false, error: "Forbidden" }, 403, origin);
  if (!dbReady(env)) return jsonResponse({ ok: false, error: "Service unavailable" }, 503, origin);

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const attempts = await bumpRateKey(env, "order-claim:" + ip, 60 * 60 * 1000);
  if (attempts > 12) return jsonResponse({ ok: false, error: "محاولات كثيرة. حاول لاحقاً." }, 429, origin);

  const customerId = await resolveAccountCustomer(request, env);
  if (!customerId) return jsonResponse({ ok: false, error: "انتهت الجلسة أو يلزم تسجيل الدخول من جديد." }, 401, origin);

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "بيانات غير صالحة." }, 400, origin);
  }
  const code = String(body && body.code || "").trim().toUpperCase();
  if (!/^[0-9A-HJKMNP-TV-Z]{6}$/.test(code)) {
    return jsonResponse({ ok: false, error: "كود التتبع غير صالح." }, 400, origin);
  }

  try {
    const order = await env.DB.prepare("SELECT id, customer_id FROM orders WHERE id = ?").bind(code).first();
    if (!order) return jsonResponse({ ok: false, error: "Not found" }, 404, origin);
    if (order.customer_id && String(order.customer_id) !== customerId) {
      return jsonResponse({ ok: false, error: "هذا الطلب مرتبط بحساب آخر." }, 409, origin);
    }
    if (!order.customer_id) {
      const saved = await env.DB.prepare(
        "UPDATE orders SET customer_id = ?, updated_at = ? WHERE id = ? AND customer_id IS NULL"
      ).bind(customerId, isoNow(), code).run();
      if (!saved.meta || saved.meta.changes !== 1) {
        const current = await env.DB.prepare("SELECT customer_id FROM orders WHERE id = ?").bind(code).first();
        if (!current || String(current.customer_id || "") !== customerId) {
          return jsonResponse({ ok: false, error: "تعذر ربط الطلب. حدّث الصفحة وحاول مرة ثانية." }, 409, origin);
        }
      }
    }
    return jsonResponse({ ok: true, message: "تم ربط الطلب بحسابك بنجاح." }, 200, origin);
  } catch (error) {
    console.error("customer order claim failed", JSON.stringify({ errorName: (error && error.name) || "Error" }));
    return jsonResponse({ ok: false, error: "تعذر ربط الطلب حالياً." }, 503, origin);
  }
}

async function handleCustomerOrdersLookup(request, env, origin, url) {
  if (request.method !== "GET") return jsonResponse({ ok: false, error: "Method not allowed" }, 405, origin);
  if (!isAllowedOrigin(origin)) return jsonResponse({ ok: false, error: "Forbidden" }, 403, origin);
  if (!dbReady(env)) return jsonResponse({ ok: false, error: "Service unavailable" }, 503, origin);

  const customerId = await resolveAccountCustomer(request, env);
  if (!customerId) return jsonResponse({ ok: false, error: "انتهت الجلسة أو يلزم تسجيل الدخول من جديد." }, 401, origin);

  try {
    const result = await env.DB.prepare(
      "SELECT id, status, lines_json, total, delivery_fee, created_at FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT 50"
    ).bind(customerId).all();
    const orders = (result && result.results ? result.results : []).map((order) => {
      let items = [];
      try {
        const parsed = JSON.parse(order.lines_json || "[]");
        if (Array.isArray(parsed)) items = parsed.filter((line) => typeof line === "string").slice(0, 25);
      } catch { items = []; }
      return { id: String(order.id || ""), status: String(order.status || "new"), items,
        subtotal: Math.max(0, Number(order.total || 0) - Number(order.delivery_fee || 0)),
        deliveryFee: Number(order.delivery_fee || 0), total: Number(order.total || 0),
        createdAt: String(order.created_at || "") };
    });
    return jsonResponse({ ok: true, orders }, 200, origin);
  } catch (error) {
    console.error("customer orders lookup failed", JSON.stringify({ errorName: (error && error.name) || "Error" }));
    return jsonResponse({ ok: false, error: "Lookup unavailable" }, 503, origin);
  }
}

async function listCatalog(request, env, origin) {
  if (request.method !== "GET") return jsonResponse({ ok: false, error: "Method not allowed" }, 405, origin);
  if (!dbReady(env)) return jsonResponse({ ok: false, error: "Service unavailable" }, 503, origin);
  try {
    const [categoryResult, productResult] = await Promise.all([
      env.DB.prepare(
        "SELECT id,label,title,description,image_url,image_alt,ingredients_json,sort_order " +
        "FROM categories WHERE active=1 ORDER BY sort_order,id"
      ).all(),
      env.DB.prepare(
        "SELECT p.product_id,p.name,p.detail,p.category,p.price,p.image_url,p.sort_order " +
        "FROM products p INNER JOIN categories c ON c.id=p.category " +
        "WHERE p.active=1 AND c.active=1 " +
        "ORDER BY c.sort_order,c.id,p.sort_order,p.name"
      ).all()
    ]);
    const categories = (categoryResult.results || []).map((row) => {
      let ingredients = [];
      try {
        const parsed = JSON.parse(row.ingredients_json || "[]");
        if (Array.isArray(parsed)) ingredients = parsed.filter((item) => typeof item === "string").slice(0, 40);
      } catch { ingredients = []; }
      return {
        id: String(row.id || ""),
        label: String(row.label || ""),
        title: String(row.title || ""),
        description: String(row.description || ""),
        image_url: String(row.image_url || ""),
        image_alt: String(row.image_alt || row.label || ""),
        ingredients,
        sort_order: Number(row.sort_order || 0)
      };
    });
    const products = (productResult.results || []).map((row) => ({
      product_id: String(row.product_id || ""),
      name: String(row.name || ""),
      detail: String(row.detail || ""),
      category: String(row.category || ""),
      price: Number(row.price || 0),
      image_url: String(row.image_url || ""),
      sort_order: Number(row.sort_order || 0)
    }));
    return jsonResponse({ ok: true, categories, products }, 200, origin);
  } catch (error) {
    console.error("catalog read failed", JSON.stringify({ errorName: (error && error.name) || "Error" }));
    return jsonResponse({ ok: false, error: "Catalog unavailable" }, 503, origin);
  }
}

async function handleOrder(request, env, origin, url) {
  if (request.method !== "POST") {
    return jsonResponse({ ok: false, error: "Method not allowed" }, 405, origin);
  }

  if (url.pathname !== "/order") {
    return jsonResponse({ ok: false, error: "Not found" }, 404, origin);
  }

  if (!isAllowedOrigin(origin)) {
    return jsonResponse({ ok: false, error: "Forbidden" }, 403, origin);
  }

  const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
  const ipCount = await bumpRateKey(env, "order-ip:" + clientIp, ORDER_RATE_WINDOW_MS);

  if (ipCount > ORDER_RATE_LIMIT) {
    return jsonResponse({ ok: false, error: "Too many requests" }, 429, origin);
  }

  const previewOnly = env.PREVIEW_ONLY === true || env.PREVIEW_ONLY === "true";
  if (!previewOnly && (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID)) {
    return jsonResponse({ ok: false, error: "Service not configured" }, 500, origin);
  }

  const rawBody = await request.text();

  if (rawBody.length > ORDER_MAX_BODY_BYTES) {
    return jsonResponse({ ok: false, error: "Payload too large" }, 413, origin);
  }

  let body;

  try {
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON" }, 400, origin);
  }

  if (!(await verifyTurnstile(body && body.turnstileToken, request, env))) {
    return jsonResponse({ ok: false, error: "تعذر التحقق الأمني. حدّث الصفحة وحاول مرة ثانية." }, 403, origin);
  }

  const identity = await resolveOrderCustomer(request, env);
  if (identity.error) return jsonResponse({ ok: false, error: identity.error }, identity.status, origin);

  const customer = body && body.customer;
  const items = body && body.items;
  const deliveryFee = body && body.deliveryFee;
  const area = body && typeof body.area === "string"
    ? body.area.trim()
    : "";
  const note = body && typeof body.note === "string" ? body.note.trim() : "";

  if (
    !customer ||
    typeof customer.name !== "string" ||
    typeof customer.phone !== "string" ||
    typeof customer.address !== "string" ||
    !customer.name.trim() ||
    !customer.phone.trim() ||
    !customer.address.trim() ||
    customer.name.length > 120 ||
    customer.phone.length > 40 ||
    customer.address.length > 500 ||
    (body.note !== undefined && (typeof body.note !== "string" || body.note.length > 500)) ||
    !Array.isArray(items) ||
    items.length < 1 ||
    items.length > 25 ||
    !Number.isInteger(deliveryFee) ||
    ![3000, 5000].includes(deliveryFee)
  ) {
    return jsonResponse({ ok: false, error: "Invalid order" }, 400, origin);
  }

  const quantitiesById = new Map();

  for (const item of items) {
    if (
      !item ||
      typeof item.id !== "string" ||
      !Number.isInteger(item.qty) ||
      item.qty < 1 ||
      item.qty > 99
    ) {
      return jsonResponse({ ok: false, error: "Invalid item" }, 400, origin);
    }

    const previousQty = quantitiesById.get(item.id) || 0;

    if (previousQty + item.qty > 99) {
      return jsonResponse({ ok: false, error: "Quantity limit exceeded" }, 400, origin);
    }

    quantitiesById.set(item.id, previousQty + item.qty);
  }

  if (!dbReady(env)) {
    return jsonResponse({ ok: false, error: "Service unavailable" }, 503, origin);
  }

  const productIds = Array.from(quantitiesById.keys());
  const placeholders = productIds.map(() => "?").join(",");
  let catalogProducts;
  try {
    const result = await env.DB.prepare(
      "SELECT p.product_id,p.name,p.detail,p.price FROM products p " +
      "INNER JOIN categories c ON c.id=p.category " +
      `WHERE p.active=1 AND c.active=1 AND p.product_id IN (${placeholders})`
    ).bind(...productIds).all();
    catalogProducts = new Map((result.results || []).map((row) => [String(row.product_id), row]));
  } catch (error) {
    console.error("order catalog validation failed", JSON.stringify({ errorName: (error && error.name) || "Error" }));
    return jsonResponse({ ok: false, error: "Catalog unavailable" }, 503, origin);
  }

  if (catalogProducts.size !== productIds.length) {
    return jsonResponse({ ok: false, error: "Unknown or unavailable product" }, 400, origin);
  }

  let subtotal = 0;
  const orderLines = [];

  for (const [id, qty] of quantitiesById.entries()) {
    const product = catalogProducts.get(id);
    const unitPrice = Number(product.price);
    if (!Number.isSafeInteger(unitPrice) || unitPrice < 100 || unitPrice > 10000000) {
      return jsonResponse({ ok: false, error: "Invalid product price" }, 409, origin);
    }
    const amount = unitPrice * qty;
    if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(subtotal + amount)) {
      return jsonResponse({ ok: false, error: "Order total is invalid" }, 400, origin);
    }
    subtotal += amount;
    const detail = product.detail ? ` (${product.detail})` : "";
    orderLines.push(`${product.name}${detail} × ${qty} = ${money(amount)} د.ع`);
  }

  const total = subtotal + deliveryFee;
  const fingerprint = await sha256Hex(
    [
      customer.name.trim(),
      customer.phone.trim(),
      customer.address.trim(),
      area,
      note,
      String(deliveryFee),
      JSON.stringify(items)
    ].join("|")
  );

  const duplicateKey = "order-dup:" + fingerprint;
  const duplicateCount = await bumpRateKey(env, duplicateKey, ORDER_DUPLICATE_WINDOW_MS);

  if (duplicateCount > 1) {
    return jsonResponse({ ok: false, error: "Duplicate order" }, 409, origin);
  }

  const orderCode = await allocateOrderCode(env);

  const text = formatOrderMessage({
    code: orderCode,
    name: customer.name.trim(),
    phone: customer.phone.trim(),
    address: customer.address.trim(),
    area,
    note,
    lines: orderLines,
    subtotal,
    deliveryFee,
    total
  });

  try {
    let adminChatId = null;
    let adminMessageId = null;
    if (!previewOnly) {
      const result = await telegram(env, "sendMessage", {
        chat_id: env.TELEGRAM_CHAT_ID,
        text,
        disable_web_page_preview: true,
        reply_markup: ORDER_KEYBOARD
      });

      if (!result.ok) {
        await clearRateKey(env, duplicateKey);
        return jsonResponse({ ok: false, error: "Telegram delivery failed" }, 502, origin);
      }

      adminChatId = env.TELEGRAM_CHAT_ID;
      adminMessageId =
        result.data && result.data.result && Number.isInteger(result.data.result.message_id)
          ? result.data.result.message_id
          : null;
    }

    const stored = await persistOrder(env, {
      id: orderCode,
      customerId: identity.customerId,
      name: customer.name.trim(),
      phone: customer.phone.trim(),
      address: customer.address.trim(),
      area,
      lines: orderLines,
      subtotal,
      deliveryFee,
      total,
      adminChatId,
      adminMessageId
    });

    if (!stored) {
      await clearRateKey(env, duplicateKey);
      return jsonResponse({ ok: false, error: "Order could not be saved" }, 502, origin);
    }

    return jsonResponse({
      ok: true,
      orderId: orderCode,
      orderMessage: text,
      customerLink: customerOrderLink(env, orderCode)
    }, 200, origin);
  } catch {
    await clearRateKey(env, duplicateKey);
    return jsonResponse({ ok: false, error: "Delivery service unavailable" }, 502, origin);
  }
}

// ---------------------------------------------------------------------------
// Customer bot — additive only. No admin code path is modified.
// ---------------------------------------------------------------------------

function customerBotEnabled() {
  return false;
}

const CUSTOMER_WEBHOOK_PATH = "/telegram/customer-webhook";
const CUSTOMER_WEBHOOK_TARGET = "https://dolma-orders.bblaock.workers.dev" + CUSTOMER_WEBHOOK_PATH;

const ORDER_CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const ORDER_CODE_LENGTH = 6;

const CUSTOMER_RATE_LIMIT = 30;
const CUSTOMER_RATE_WINDOW_MS = 60 * 60 * 1000;

function newOrderCode() {
  const bytes = new Uint8Array(ORDER_CODE_LENGTH);
  crypto.getRandomValues(bytes);
  let out = "";

  for (let i = 0; i < ORDER_CODE_LENGTH; i += 1) {
    out += ORDER_CODE_ALPHABET[bytes[i] % ORDER_CODE_ALPHABET.length];
  }

  return out;
}

function isoNow() {
  return new Date().toISOString();
}

function dbReady(env) {
  return Boolean(env && env.DB && typeof env.DB.prepare === "function");
}

function customerOrderLink(env, code) {
  if (!customerBotEnabled()) return null;
  const raw = String((env && env.TELEGRAM_CUSTOMER_BOT_USERNAME) || "")
    .trim()
    .replace(/^@/, "");

  if (!raw || /^REPLACE/i.test(raw) || !/^[A-Za-z0-9_]{5,32}$/.test(raw)) {
    return null;
  }

  return "https://t.me/" + raw + "?start=" + code;
}

async function allocateOrderCode(env) {
  if (!dbReady(env)) {
    return newOrderCode();
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = newOrderCode();

    try {
      const row = await env.DB.prepare("SELECT id FROM orders WHERE id = ?").bind(code).first();
      if (!row) {
        return code;
      }
    } catch {
      return code;
    }
  }

  return newOrderCode();
}

async function persistOrder(env, order) {
  if (!dbReady(env)) {
    return false;
  }

  try {
    await env.DB.prepare(
      "INSERT INTO orders (id, status, customer_id, customer_name, customer_phone, customer_address, area, lines_json, subtotal, delivery_fee, total, admin_chat_id, admin_message_id) VALUES (?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(
      order.id,
      order.customerId || null,
      order.name,
      order.phone,
      order.address,
      order.area,
      JSON.stringify(order.lines),
      order.subtotal,
      order.deliveryFee,
      order.total,
      order.adminChatId === null || order.adminChatId === undefined ? null : String(order.adminChatId),
      order.adminMessageId === null || order.adminMessageId === undefined ? null : order.adminMessageId
    ).run();

    return true;
  } catch (error) {
    console.error("persistOrder failed", JSON.stringify({
      id: order.id,
      errorName: (error && error.name) || "Error"
    }));

    return false;
  }
}

function buildCustomerOrderText(order) {
  const lines = [
    "🔖 #" + order.id,
    STATUS_LABELS[order.status] || String(order.status || ""),
    "",
    "الإجمالي: " + money(order.total) + " د.ع",
    "أجور التوصيل: " + money(order.delivery_fee) + " د.ع"
  ];

  if (order.area) {
    lines.push("المنطقة: " + order.area);
  }

  if (typeof order.created_at === "string" && order.created_at.length >= 10) {
    lines.push("التاريخ: " + order.created_at.slice(0, 10));
  }

  return lines.join("\n");
}

const CUSTOMER_STATUS_LABELS = {
  new: "تم استلام الطلب",
  accepted: "تم قبول الطلب",
  preparing: "قيد التحضير",
  ready: "جاهز للتوصيل",
  delivered: "تم التوصيل",
  rejected: "تم رفض الطلب"
};

const CUSTOMER_STAGES = ["new", "accepted", "preparing", "ready", "delivered"];

function customerWelcomeKeyboard() {
  return { inline_keyboard: [[{ text: "📦 متابعة طلباتي", callback_data: "myorders" }]] };
}

function customerOrderKeyboard(orderId) {
  return { inline_keyboard: [[{ text: "🔄 تحديث الحالة", callback_data: "refresh:" + orderId }]] };
}

function escapeHtml(value) {
  return String(value === null || value === undefined ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function renderCustomerOrderCard(order) {
  const status = String(order.status || "new");
  const statusLabel = CUSTOMER_STATUS_LABELS[status] || status;
  const separator = "━━━━━━━━━━━━━━━━";

  const lines = [
    "<b>تفاصيل الطلب</b>",
    separator,
    "رمز التتبع",
    "<code>" + escapeHtml(order.id) + "</code>",
    "",
    "حالة الطلب",
    "<b>" + escapeHtml(statusLabel) + "</b>"
  ];

  if (status === "rejected") {
    lines.push("", "تم إيقاف الطلب بعد رفضه.");
  } else {
    const currentIndex = CUSTOMER_STAGES.indexOf(status);
    const progress = CUSTOMER_STAGES.map((stage, index) => {
      const label = escapeHtml(CUSTOMER_STATUS_LABELS[stage]);
      if (index < currentIndex) return "✓  " + label;
      if (index === currentIndex) return "●  <b>" + label + "</b>";
      return "○  " + label;
    });
    lines.push("", "<b>مراحل الطلب</b>", ...progress);
  }

  lines.push(separator, "<b>ملخص المبلغ</b>");
  lines.push("قيمة الطلب: <b>" + escapeHtml(money(Math.max(0, Number(order.total || 0) - Number(order.delivery_fee || 0)))) + " د.ع</b>");
  lines.push("التوصيل: " + escapeHtml(money(order.delivery_fee)) + " د.ع");
  lines.push("الإجمالي: <b>" + escapeHtml(money(order.total)) + " د.ع</b>");

  if (order.area) lines.push("", "منطقة التوصيل: " + escapeHtml(order.area));
  if (typeof order.created_at === "string" && order.created_at.length >= 10) {
    lines.push("تاريخ الطلب: " + escapeHtml(order.created_at.slice(0, 10)));
  }
  return lines.join(String.fromCharCode(10));
}

function renderCustomerOrders(orders) {
  if (!orders || !orders.length) {
    return "لا توجد طلبات مرتبطة بمحادثتك.\n\nأرسل رمز الطلب مع الأمر:\n/start ABC123";
  }

  return orders.map(renderCustomerOrderCard).join("\n\n➖➖➖➖➖\n\n");
}

async function deleteTerminalTrackingCard(env, orderId) {
  if (!dbReady(env) || !orderId) return;

  try {
    const order = await env.DB.prepare("SELECT id, customer_chat_id, notified_status FROM orders WHERE id = ?").bind(orderId).first();
    if (!order || !order.customer_chat_id || !order.notified_status) return;

    const messageId = Number(order.notified_status);
    if (!Number.isInteger(messageId) || messageId <= 0) return;

    const shared = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE notified_status = ? AND id != ?").bind(order.notified_status, orderId).first();
    if (shared && shared.n > 0) return;

    await telegram(env, "deleteMessage", {
      chat_id: order.customer_chat_id,
      message_id: messageId
    }, env.TELEGRAM_CUSTOMER_BOT_TOKEN);

    await env.DB.prepare("UPDATE orders SET notified_status = NULL WHERE id = ?").bind(orderId).run();
  } catch (error) {
    console.error("terminal card delete failed", JSON.stringify({
      errorName: (error && error.name) || "Error"
    }));
  }
}

async function sendCustomerOrderCards(env, chatId, orders) {
  for (const order of orders) {
    if (order.notified_status) continue;

    const sent = await replyCustomer(env, chatId, renderCustomerOrderCard(order), customerOrderKeyboard(order.id), "HTML");

    if (!sent || !sent.ok || !sent.data || !sent.data.result) continue;

    try {
      await env.DB.prepare("UPDATE orders SET notified_status = ? WHERE id = ? AND customer_chat_id = ?")
        .bind(String(sent.data.result.message_id), order.id, String(chatId)).run();
    } catch {
      // tracking pointer is best-effort
    }
  }
}

const ADMIN_INBOX_APP_URL = "https://dollma.pages.dev/admin-inbox/";

async function notifyAdminOfCustomerMessage(env, conversationId, chatId, message) {
  if (!dbReady(env) || !conversationId || !env.TELEGRAM_CHAT_ID) return;

  try {
    const conv = await env.DB.prepare("SELECT customer_name FROM conversations WHERE id = ?")
      .bind(conversationId).first();
    if (!conv) return;

    await env.DB.prepare("UPDATE conversations SET needs_admin = 1, status = 'open', archived_at = NULL, acknowledged_at = NULL, updated_at = ? WHERE id = ?")
      .bind(isoNow(), conversationId).run();

    const customerName = String(conv.customer_name || "زبون").slice(0, 80);
    const appUrl = ADMIN_INBOX_APP_URL + "?conversation_id=" + encodeURIComponent(String(conversationId));

    await telegram(env, "sendMessage", {
      chat_id: env.TELEGRAM_CHAT_ID,
      text: "🔔 رسالة جديدة من زبون\nالاسم: " + customerName,
      reply_markup: {
        inline_keyboard: [[
          { text: "فتح المحادثة", web_app: { url: appUrl } }
        ]]
      },
      disable_web_page_preview: true
    });
  } catch (error) {
    console.error("admin inbox notification failed", JSON.stringify({
      errorName: (error && error.name) || "Error"
    }));
  }
}
async function handleCustomerCallback(env, query) {
  const chatId = query.message && query.message.chat && query.message.chat.id;
  const messageId = query.message && query.message.message_id;
  const data = query.data;

  const answer = async (text) => {
    try {
      await telegram(env, "answerCallbackQuery", {
        callback_query_id: query.id,
        text: text || ""
      }, env.TELEGRAM_CUSTOMER_BOT_TOKEN);
    } catch {
      // answering must never throw
    }
  };

  if (!chatId || !dbReady(env)) {
    await answer("الخدمة غير متاحة حالياً");
    return;
  }

  if (data === "noop") {
    await answer("");
    return;
  }

  if (typeof data === "string" && data.indexOf("detail:") === 0) {
    const orderId = data.slice(7);
    let order = null;
    try {
      order = await env.DB.prepare("SELECT id, status, total, delivery_fee, area, created_at FROM orders WHERE id = ? AND customer_chat_id = ?")
        .bind(orderId, String(chatId)).first();
    } catch { order = null; }
    if (!order) { await answer("الطلب غير متاح"); return; }
    const edit = await telegram(env, "editMessageText", {
      chat_id: chatId, message_id: messageId, text: renderCustomerOrderCard(order),
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: [[{ text: "رجوع إلى الطلبات", callback_data: "orders:list" }]] },
      disable_web_page_preview: true
    }, env.TELEGRAM_CUSTOMER_BOT_TOKEN);
    await answer(edit.ok ? "" : "تعذر عرض تفاصيل الطلب");
    return;
  }

  if (data === "orders:list") {
    let rows = [];
    try {
      const result = await env.DB.prepare("SELECT id, status, total, delivery_fee, area, created_at FROM orders WHERE customer_chat_id = ? ORDER BY CASE WHEN status IN ('delivered', 'rejected') THEN 1 ELSE 0 END, created_at DESC LIMIT 10")
        .bind(String(chatId)).all();
      rows = (result && result.results) || [];
    } catch { rows = []; }
    const menu = customerOrdersMenu(rows);
    const edit = await telegram(env, "editMessageText", {
      chat_id: chatId, message_id: messageId, text: menu.text, reply_markup: menu.reply_markup, parse_mode: "HTML",
      disable_web_page_preview: true
    }, env.TELEGRAM_CUSTOMER_BOT_TOKEN);
    await answer(edit.ok ? "" : "تعذر تحديث قائمة الطلبات");
    return;
  }

  if (typeof data === "string" && data.indexOf("refresh:") === 0) {
    const orderId = data.slice(8);

    let order = null;

    try {
      order = await env.DB.prepare(
        "SELECT id, status, total, delivery_fee, area, created_at FROM orders WHERE id = ? AND customer_chat_id = ?"
      ).bind(orderId, String(chatId)).first();
    } catch {
      order = null;
    }

    if (!order) {
      await answer("الطلب غير متاح");
      return;
    }

    const isTerminal = order.status === "delivered" || order.status === "rejected";

    if (isTerminal) {
      if (messageId) {
        try {
          await telegram(env, "deleteMessage", {
            chat_id: chatId,
            message_id: messageId
          }, env.TELEGRAM_CUSTOMER_BOT_TOKEN);
        } catch {
          // deletion is best-effort
        }
      }

      try {
        await env.DB.prepare(
          "UPDATE orders SET notified_status = NULL WHERE id = ? AND customer_chat_id = ?"
        ).bind(order.id, String(chatId)).run();
      } catch {
        // pointer cleanup is best-effort
      }

      await answer("انتهى هذا الطلب ولا يمكن تحديثه");
      return;
    }

    const text = renderCustomerOrderCard(order);

    if (messageId) {
      const edit = await telegram(env, "editMessageText", {
        chat_id: chatId,
        message_id: messageId,
        text,
        parse_mode: "HTML",
        reply_markup: customerOrderKeyboard(order.id),
        disable_web_page_preview: true
      }, env.TELEGRAM_CUSTOMER_BOT_TOKEN);

      if (edit.ok) {
        await answer("تم تحديث الحالة");
        return;
      }

      const reason = String(edit.description || "").toLowerCase();

      if (reason.includes("not modified")) {
        await answer("الحالة محدثة بالفعل");
        return;
      }
    }

    const sent = await replyCustomer(env, chatId, text, customerOrderKeyboard(order.id), "HTML");

    if (!sent || !sent.ok) {
      await answer("تعذر التحديث");
      return;
    }

    if (sent.data && sent.data.result && sent.data.result.message_id) {
      try {
        await env.DB.prepare(
          "UPDATE orders SET notified_status = ? WHERE id = ? AND customer_chat_id = ?"
        ).bind(String(sent.data.result.message_id), order.id, String(chatId)).run();
      } catch {
        // pointer is best-effort
      }
    }

    await answer("تم تحديث الحالة");
    return;
  }

  if (data !== "myorders") {
    await answer("إجراء غير معروف");
    return;
  }

  let rows = [];

  try {
    const result = await env.DB.prepare(
      "SELECT id, status, total, delivery_fee, area, created_at, notified_status FROM orders WHERE customer_chat_id = ? AND status NOT IN ('delivered', 'rejected') ORDER BY created_at DESC LIMIT 10"
    ).bind(String(chatId)).all();

    rows = (result && result.results) || [];
  } catch {
    rows = [];
  }

  if (!rows.length) {
    await answer("لا توجد طلبات نشطة");
    await replyCustomer(env, chatId, "لا توجد طلبات نشطة حالياً.\n\nأرسل رمز الطلب مع الأمر:\n/start ABC123");
    return;
  }

  await sendCustomerOrderCards(env, chatId, rows);
  await answer("");
}

async function replyCustomer(env, chatId, text, replyMarkup, parseMode) {
  const payload = {
    chat_id: chatId,
    text,
    disable_web_page_preview: true
  };

  if (replyMarkup) {
    payload.reply_markup = replyMarkup;
  }

  if (parseMode) {
    payload.parse_mode = parseMode;
  }

  return telegram(env, "sendMessage", payload, env.TELEGRAM_CUSTOMER_BOT_TOKEN);
}

async function customerRateLimited(env, chatId) {
  if (!dbReady(env)) {
    return false;
  }

  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const cutoffIso = new Date(now - CUSTOMER_RATE_WINDOW_MS).toISOString();

  try {
    const row = await env.DB.prepare(
      "INSERT INTO customer_rate (chat_id, window_start, count) VALUES (?, ?, 1) ON CONFLICT(chat_id) DO UPDATE SET count = CASE WHEN customer_rate.window_start < ? THEN 1 ELSE customer_rate.count + 1 END, window_start = CASE WHEN customer_rate.window_start < ? THEN ? ELSE customer_rate.window_start END RETURNING count"
    ).bind(String(chatId), nowIso, cutoffIso, cutoffIso, nowIso).first();

    const count = row && typeof row.count === "number" ? row.count : 1;

    return count > CUSTOMER_RATE_LIMIT;
  } catch {
    return false;
  }
}

function isStartCommand(text) {
  return typeof text === "string" && /^\/start(?:@\w+)?(?:\s|$)/.test(text.trim());
}

function parseStartPayload(text) {
  if (typeof text !== "string") {
    return null;
  }

  const match = text.trim().match(/^\/start(?:@\w+)?\s+(\S+)$/);

  if (!match) {
    return null;
  }

  const code = match[1].trim().toUpperCase();

  return /^[0-9A-HJKMNP-TV-Z]{6}$/.test(code) ? code : null;
}

async function handleCustomerStart(env, chatId, code) {
  if (!dbReady(env)) {
    await replyCustomer(env, chatId, "الخدمة غير متاحة حالياً");
    return;
  }

  if (!code) {
    await replyCustomer(
      env,
      chatId,
      "أهلاً بك في دولمة ست البيت 👋\n\n" +
        "يمكنك متابعة طلباتك ومعرفة حالتها في أي وقت من هنا.\n\n" +
        "اضغط «متابعة طلباتي» لعرض طلباتك، أو أرسل رمز الطلب مع الأمر:\n/start ABC123",
      customerWelcomeKeyboard()
    );
    return;
  }

  let order = null;

  try {
    order = await env.DB.prepare(
      "SELECT id, status, total, delivery_fee, area, created_at, customer_chat_id FROM orders WHERE id = ?"
    ).bind(code).first();
  } catch {
    order = null;
  }

  if (!order) {
    await replyCustomer(env, chatId, "⚠️ لم يتم العثور على الطلب #" + code);
    return;
  }

  const owner = order.customer_chat_id === null || order.customer_chat_id === undefined
    ? null
    : String(order.customer_chat_id);

  if (owner !== null && owner !== String(chatId)) {
    await replyCustomer(env, chatId, "⚠️ هذا الطلب مرتبط بمحادثة أخرى.");
    return;
  }

  if (owner === null) {
    try {
      const claim = await env.DB.prepare(
        "UPDATE orders SET customer_chat_id = ?, linked_at = ?, updated_at = ? WHERE id = ? AND customer_chat_id IS NULL"
      ).bind(String(chatId), isoNow(), isoNow(), code).run();

      const claimed = Boolean(claim && claim.meta && Number(claim.meta.changes) > 0);

      if (!claimed) {
        const fresh = await env.DB.prepare(
          "SELECT customer_chat_id FROM orders WHERE id = ?"
        ).bind(code).first();

        if (fresh && String(fresh.customer_chat_id) !== String(chatId)) {
          await replyCustomer(env, chatId, "⚠️ هذا الطلب مرتبط بمحادثة أخرى.");
          return;
        }
      }
    } catch {
      // a failed claim must not block the status reply
    }
  }

  const linked = await replyCustomer(
    env,
    chatId,
    "✓ تم ربط الطلب بمحادثتك\n\n" + renderCustomerOrderCard(order),
    customerOrderKeyboard(order.id),
    "HTML"
  );

  if (linked && linked.ok && linked.data && linked.data.result && linked.data.result.message_id) {
    try {
      await env.DB.prepare("UPDATE orders SET notified_status = ? WHERE id = ? AND customer_chat_id = ?")
        .bind(String(linked.data.result.message_id), order.id, String(chatId)).run();
    } catch {
      // pointer is best-effort
    }
  }
}

async function handleCustomerStatus(env, chatId) {
  if (!dbReady(env)) {
    await replyCustomer(env, chatId, "الخدمة غير متاحة حالياً");
    return;
  }

  let rows = [];

  try {
    const result = await env.DB.prepare(
      "SELECT id, status, total, delivery_fee, area, created_at, notified_status FROM orders WHERE customer_chat_id = ? AND status NOT IN ('delivered', 'rejected') ORDER BY created_at DESC LIMIT 10"
    ).bind(String(chatId)).all();

    rows = (result && result.results) || [];
  } catch {
    rows = [];
  }

  if (!rows.length) {
    await replyCustomer(env, chatId, "لا توجد طلبات نشطة حالياً.\n\nأرسل رمز الطلب مع الأمر:\n/start ABC123");
    return;
  }

  await sendCustomerOrderCards(env, chatId, rows);
}

async function handleCustomerCommand(env, chatId, text) {
  const trimmed = typeof text === "string" ? text.trim() : "";

  if (isStartCommand(trimmed)) {
    await handleCustomerStart(env, chatId, parseStartPayload(trimmed));
    return;
  }

  if (/^\/status(?:@\w+)?$/.test(trimmed)) {
    await handleCustomerStatus(env, chatId);
    return;
  }

  const bareCode = trimmed.toUpperCase();

  if (/^[0-9A-HJKMNP-TV-Z]{6}$/.test(bareCode)) {
    await handleCustomerStart(env, chatId, bareCode);
    return;
  }

  await replyCustomer(env, chatId, "تم استلام رسالتك وسيتم الرد عليك من فريق الدعم في أقرب وقت.");
}

function isCustomerCommand(text) {
  return typeof text === "string" && /^\//.test(text.trim());
}

function customerMessageKind(message) {
  if (typeof message.text === "string" && message.text.trim()) return "text";
  if (message.photo) return "photo";
  if (message.document) return "document";
  if (message.voice) return "voice";
  if (message.video) return "video";
  if (message.audio) return "audio";
  if (message.sticker) return "sticker";
  return "other";
}

function customerMessageBody(message) {
  if (typeof message.text === "string" && message.text.trim()) return message.text.trim();
  if (typeof message.caption === "string" && message.caption.trim()) return message.caption.trim();
  return "[" + customerMessageKind(message) + "]";
}
function customerMessageFileInfo(message) {
  if (Array.isArray(message.photo) && message.photo.length) { const f=message.photo[message.photo.length-1]; return {file_id:f.file_id,file_unique_id:f.file_unique_id||null,file_name:null,mime_type:"image/jpeg",file_size:Number(f.file_size||0)||null}; }
  const f=message.document;
  if (f && typeof f.file_id==="string" && /^image\/(jpeg|png|webp)$/i.test(String(f.mime_type||""))) return {file_id:f.file_id,file_unique_id:f.file_unique_id||null,file_name:String(f.file_name||"image").slice(0,180),mime_type:f.mime_type,file_size:Number(f.file_size||0)||null};
  return null;
}

async function claimCustomerUpdate(env, updateId) {
  if (!Number.isInteger(updateId) || !dbReady(env)) return true;

  try {
    const res = await env.DB.prepare(
      "INSERT OR IGNORE INTO telegram_updates (update_id, received_at) VALUES (?, ?)"
    ).bind(updateId, isoNow()).run();

    return Boolean(res.meta && res.meta.changes === 1);
  } catch {
    return true;
  }
}

async function ensureConversation(env, chatId, from) {
  if (!dbReady(env)) return null;

  const now = isoNow();
  const name = [from.first_name, from.last_name].filter(Boolean).join(" ").trim() || null;

  try {
    const row = await env.DB.prepare(
      "INSERT INTO conversations (customer_chat_id, customer_name, customer_username, status, unread_count, state_version, created_at, updated_at) VALUES (?, ?, ?, 'open', 0, 1, ?, ?) ON CONFLICT(customer_chat_id) DO UPDATE SET customer_name = excluded.customer_name, customer_username = excluded.customer_username, status = 'open', archived_at = NULL, acknowledged_at = NULL, updated_at = excluded.updated_at RETURNING id"
    ).bind(String(chatId), name, from.username || null, now, now).first();

    return row && Number.isInteger(row.id) ? row.id : null;
  } catch {
    return null;
  }
}

async function recordCustomerInbound(env, conversationId, chatId, message, updateId) {
  if (!dbReady(env) || !conversationId) return;

  const now = isoNow();
  const body = customerMessageBody(message);
  const kind = customerMessageKind(message);
  const file = customerMessageFileInfo(message);

  try {
    const inserted = await env.DB.prepare(
      "INSERT OR IGNORE INTO messages (conversation_id, direction, sender_type, sender_id, body, kind, file_id, file_unique_id, file_name, mime_type, file_size, telegram_message_id, telegram_update_id, created_at) VALUES (?, 'in', 'customer', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(conversationId, String(chatId), body, kind, file?.file_id||null, file?.file_unique_id||null, file?.file_name||null, file?.mime_type||null, file?.file_size||null, message.message_id||null, Number.isInteger(updateId)?updateId:null, now).run();

    if (!inserted.meta || inserted.meta.changes !== 1) return;

    await env.DB.prepare(
      "UPDATE conversations SET unread_count = unread_count + 1, last_message_at = ?, last_inbound_at = ?, acknowledged_at = NULL, status = 'open', archived_at = NULL, state_version = state_version + 1, updated_at = ? WHERE id = ?"
    ).bind(now, now, now, conversationId).run();
  } catch {
    // capture must never break the customer reply
  }
}

function isCustomerTrackingQuestion(text) {
  if (typeof text !== "string") return false;
  const value = text.trim();
  return /(?:كود|رمز|رقم)\s*(?:ال)?(?:طلب|تتبع)|(?:تتبع|متابعة)\s*(?:ال)?طلب|(?:طلبي|طلباتي)\s*(?:وين|شصار|شنو|حالة|كود|رقم)|(?:وين|شصار)\s*(?:وصل|صار)\s*(?:طلبي|الطلب)/i.test(value);
}

function customerOrdersMenu(rows) {
  const labels = {
    new: "تم استلام الطلب",
    accepted: "تم قبول الطلب",
    preparing: "قيد التحضير",
    ready: "جاهز للتوصيل",
    delivered: "تم التوصيل",
    rejected: "مرفوض"
  };
  const active = rows.filter((o) => o.status !== "delivered" && o.status !== "rejected");
  const previous = rows.filter((o) => o.status === "delivered" || o.status === "rejected");
  const keyboard = [];
  const addGroup = (title, items, current) => {
    if (!items.length) return;
    keyboard.push([{ text: title, callback_data: "noop" }]);
    for (const order of items) {
      const marker = current ? "🔵 " : "▫️ ";
      keyboard.push([{
        text: marker + (labels[order.status] || "قيد المراجعة") + "  ·  " + order.id,
        callback_data: "detail:" + order.id
      }]);
    }
  };
  addGroup("الطلبات الحالية", active, true);
  addGroup("الطلبات السابقة", previous, false);
  const lines = [
    "<b>طلباتك</b>",
    "",
    "🔵 الطلبات الحالية: <b>" + active.length + "</b>",
    "▫️ الطلبات السابقة: <b>" + previous.length + "</b>",
    "",
    "اختار الطلب لعرض تفاصيله."
  ];
  return {
    text: lines.join(String.fromCharCode(10)),
    reply_markup: { inline_keyboard: keyboard }
  };
}

async function handleCustomerTrackingQuestion(env, chatId) {
  if (!dbReady(env)) {
    await replyCustomer(env, chatId, "خدمة متابعة الطلبات غير متاحة حالياً. حاول بعد قليل.");
    return;
  }
  let rows = [];
  try {
    const result = await env.DB.prepare(
      "SELECT id, status, total, delivery_fee, area, created_at FROM orders WHERE customer_chat_id = ? ORDER BY CASE WHEN status IN ('delivered', 'rejected') THEN 1 ELSE 0 END, created_at DESC LIMIT 10"
    ).bind(String(chatId)).all();
    rows = (result && result.results) || [];
  } catch (error) {
    console.error("customer tracking lookup failed", JSON.stringify({ errorName: (error && error.name) || "Error" }));
    await replyCustomer(env, chatId, "تعذر جلب طلباتك حالياً. حاول مرة ثانية بعد قليل.");
    return;
  }
  if (!rows.length) {
    await replyCustomer(env, chatId, ["ما لكيت طلب مربوط بهالمحادثة حالياً.", "", "إذا عندك رمز الطلب، أرسله هنا أو افتح رابط متابعة الطلب اللي وصلك بعد إتمام الطلب حتى نربطه بحسابك."].join(String.fromCharCode(10)));
    return;
  }
  const menu = customerOrdersMenu(rows);
  await replyCustomer(env, chatId, menu.text, menu.reply_markup, "HTML");
}
async function answerCustomerWithAI(env, conversationId, chatId, message) {
  const fallback = "أتأكدلك من الإدارة وأرجعلك";
  const messageText = typeof message.text === "string" ? message.text.trim() : "";
  let answer = fallback;
  let needsAdmin = false;
  try {
    if (!env.CUSTOMER_AI_INTERNAL_KEY) throw new Error("AI internal key missing");
    const response = await env.CUSTOMER_AI.fetch("https://customer-ai.internal/customer", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Customer-AI-Key": env.CUSTOMER_AI_INTERNAL_KEY
      },
      body: JSON.stringify({ message: messageText.slice(0, 700) })
    });
    if (!response.ok) throw new Error("AI service returned " + response.status);
    const result = await response.json();
    if (result && typeof result.answer === "string" && result.answer.trim()) {
      answer = result.answer.trim().slice(0, 3500);
      needsAdmin = result.source === "fallback" || result.source === "quota_fallback" ||
        answer.includes(fallback);
    } else {
      needsAdmin = true;
    }
  } catch (error) {
    needsAdmin = true;
    console.error("customer AI request failed", JSON.stringify({
      errorName: (error && error.name) || "Error"
    }));
  }
  const sent = await replyCustomer(env, chatId, answer);
  if (needsAdmin) {
    await notifyAdminOfCustomerMessage(env, conversationId, chatId, message);
  }
  if (sent && sent.ok && sent.data && sent.data.result && conversationId && dbReady(env)) {
    try {
      await env.DB.prepare("INSERT INTO messages (conversation_id, direction, sender_type, sender_id, body, kind, telegram_message_id, created_at) VALUES (?, 'out', 'system', 'ai', ?, 'text', ?, ?)")
        .bind(conversationId, answer.slice(0, 1000), sent.data.result.message_id, isoNow()).run();
    } catch {
      // AI reply logging must not affect customer delivery
    }
  }
}

async function handleCustomerWebhook(request, env) {
  if (!customerBotEnabled(env)) {
    return new Response("Customer bot disabled", { status: 410 });
  }

  const provided = request.headers.get("X-Telegram-Bot-Api-Secret-Token");

  if (!env.TELEGRAM_CUSTOMER_WEBHOOK_SECRET || !provided || provided !== env.TELEGRAM_CUSTOMER_WEBHOOK_SECRET) {
    return new Response("Forbidden", { status: 403 });
  }

  let update = null;

  try {
    update = await request.json();
  } catch {
    return new Response("ok", { status: 200 });
  }

  const callbackQuery = update && update.callback_query;

  if (callbackQuery) {
    if (!env.TELEGRAM_CUSTOMER_BOT_TOKEN) {
      return new Response("ok", { status: 200 });
    }

    await handleCustomerCallback(env, callbackQuery);
    return new Response("ok", { status: 200 });
  }

  const message = update && update.message;

  if (!message || !message.chat || !message.chat.id) {
    return new Response("ok", { status: 200 });
  }

  if (!env.TELEGRAM_CUSTOMER_BOT_TOKEN) {
    console.error("customer webhook: missing customer bot token");
    return new Response("ok", { status: 200 });
  }

  const chatId = message.chat.id;

  if (await customerRateLimited(env, chatId)) {
    return new Response("ok", { status: 200 });
  }

  const updateId = update && update.update_id;

  if (!(await claimCustomerUpdate(env, updateId))) {
    return new Response("ok", { status: 200 });
  }

  const conversationId = await ensureConversation(env, chatId, message.from || {});

  if (!isCustomerCommand(message.text)) {
    await recordCustomerInbound(env, conversationId, chatId, message, updateId);
    await refreshCustomerCard(env, conversationId);
  }

  let humanMode = false;
  try {
    const conversationState = await env.DB.prepare("SELECT human_mode FROM conversations WHERE id = ?").bind(conversationId).first();
    humanMode = Number(conversationState?.human_mode || 0) === 1;
  } catch {
    humanMode = false;
  }

  try {
    const customerText = typeof message.text === "string" ? message.text.trim() : "";
    const normalizedText = customerText.toUpperCase();
    const isOrderCode = /^[0-9A-HJKMNP-TV-Z]{6}$/.test(normalizedText);

    if (customerText && !isCustomerCommand(customerText) && !isOrderCode) {
      if (humanMode) {
        await notifyAdminOfCustomerMessage(env, conversationId, chatId, message);
      } else if (isCustomerTrackingQuestion(customerText)) {
        await handleCustomerTrackingQuestion(env, chatId);
      } else {
        await answerCustomerWithAI(env, conversationId, chatId, message);
      }
    } else if (!customerText && !isCustomerCommand(message.text)) {
      // Photos, voice notes, and other non-text messages need a human response.
      await notifyAdminOfCustomerMessage(env, conversationId, chatId, message);
    } else {
      await handleCustomerCommand(env, chatId, message.text);
    }
  } catch (error) {
    console.error("customer webhook failed", JSON.stringify({
      errorName: (error && error.name) || "Error"
    }));
    await replyCustomer(env, chatId, "أتأكدلك من الإدارة وأرجعلك");
  }

  return new Response("ok", { status: 200 });
}

async function handleCustomerWebhookInfo(request, env) {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const provided = request.headers.get("X-Admin-Token");

  if (!env.TELEGRAM_CUSTOMER_WEBHOOK_SECRET || !provided || provided !== env.TELEGRAM_CUSTOMER_WEBHOOK_SECRET) {
    return new Response("Forbidden", { status: 403 });
  }

  if (!env.TELEGRAM_CUSTOMER_BOT_TOKEN) {
    return new Response("Service not configured", { status: 500 });
  }

  const jsonHeaders = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  };

  try {
    const info = await telegramGet(env, "getWebhookInfo", env.TELEGRAM_CUSTOMER_BOT_TOKEN);

    if (!info.ok || !info.result) {
      return new Response(
        JSON.stringify({ ok: false, error: "Telegram request failed" }),
        { status: 502, headers: jsonHeaders }
      );
    }

    const result = info.result;

    return new Response(
      JSON.stringify({
        ok: true,
        webhook: {
          url: typeof result.url === "string" ? result.url : "",
          pending_update_count: Number.isInteger(result.pending_update_count) ? result.pending_update_count : 0,
          last_error_message: typeof result.last_error_message === "string" ? result.last_error_message : null
        }
      }),
      { status: 200, headers: jsonHeaders }
    );
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: "Telegram request failed" }),
      { status: 502, headers: jsonHeaders }
    );
  }
}

function renderCustomerCard(conversation, lastBody) {
  const name = conversation.customer_name || "عميل";
  const handle = conversation.customer_username ? " (@" + conversation.customer_username + ")" : "";
  const preview = String(lastBody || "").replace(/\s+/g, " ").slice(0, 200);
  const unread = conversation.unread_count || 0;

  const lines = [
    "👤 " + name + handle,
    "💬 " + (preview || "—"),
    "🕒 " + (conversation.last_message_at || "-")
  ];

  if (unread > 0) {
    lines.push("📩 غير مقروء: " + unread);
  }

  lines.push("");
  lines.push("↩️ للرد: اضغط مطولاً على هذه الرسالة ثم «رد»");

  return lines.join("\n");
}

async function refreshCustomerCard(env, conversationId) {
  if (!dbReady(env) || !conversationId) return;

  try {
    const conv = await env.DB.prepare("SELECT * FROM conversations WHERE id = ?").bind(conversationId).first();
    if (!conv) return;

    const last = await env.DB.prepare("SELECT body FROM messages WHERE conversation_id = ? AND direction = 'in' ORDER BY id DESC LIMIT 1").bind(conversationId).first();
    const text = renderCustomerCard(conv, last ? last.body : "");

    if (conv.card_message_id) {
      const edit = await telegram(env, "editMessageText", {
        chat_id: env.TELEGRAM_CHAT_ID,
        message_id: conv.card_message_id,
        text,
        disable_web_page_preview: true
      });

      if (edit.ok) return;
    }

    const sent = await telegram(env, "sendMessage", {
      chat_id: env.TELEGRAM_CHAT_ID,
      text,
      disable_web_page_preview: true
    });

    if (!sent.ok || !sent.data || !sent.data.result) return;

    await env.DB.prepare("UPDATE conversations SET card_chat_id = ?, card_message_id = ?, updated_at = ? WHERE id = ?")
      .bind(String(env.TELEGRAM_CHAT_ID), sent.data.result.message_id, isoNow(), conversationId).run();
  } catch {
    // card refresh must never break message capture
  }
}

const ADMIN_STATUS_LABELS = {
  new: "طلب جديد",
  accepted: "تم قبول الطلب",
  preparing: "قيد التحضير",
  ready: "جاهز للتوصيل",
  delivered: "تم التوصيل",
  rejected: "مرفوض"
};

async function handleAdminCommand(env, message) {
  const rawIds = String(env.TELEGRAM_ADMIN_IDS || "").trim();
  const ids = rawIds.split(",").map((v) => v.trim()).filter(Boolean);
  const chatId = message.chat && message.chat.id;
  const fromId = message.from && message.from.id;
  const text = typeof message.text === "string" ? message.text.trim() : "";
  if (String(chatId) !== String(env.TELEGRAM_CHAT_ID) || !ids.includes(String(fromId))) return;
  if (!(text === "/orders" || text.startsWith("/orders@") || text === "الطلبات" || text === "إدارة الطلبات")) return;

  const menuUrl = env.ADMIN_INBOX_URL || "https://dollma.pages.dev/admin-inbox/";
  for (const adminId of ids) {
    if (!/^[1-9]\d*$/.test(adminId)) continue;
    const configured = await telegram(env, "setChatMenuButton", {
      chat_id: Number(adminId),
      menu_button: { type: "web_app", text: "مركز الإدارة", web_app: { url: menuUrl } }
    });
    if (!configured.ok) console.error("admin menu button setup failed", JSON.stringify({adminId, status:configured.status, description:configured.description}));
  }

  const persistentKeyboard = {
    keyboard: [[{text:"إدارة الطلبات"}]],
    resize_keyboard: true,
    is_persistent: true,
    input_field_placeholder: "اختار إدارة الطلبات"
  };
  await telegram(env, "sendMessage", {
    chat_id: chatId,
    text: "لوحة الإدارة",
    reply_markup: persistentKeyboard,
    disable_notification: true
  });

  const menu = await buildAdminOrdersMenu(env, String(chatId));
  await telegram(env, "sendMessage", {
    chat_id: chatId, text: menu.text, reply_markup: menu.reply_markup,
    disable_web_page_preview: true
  });
}

async function buildAdminOrdersMenu(env, chatId) {
  let rows = [];
  try {
    const result = await env.DB.prepare(
      "SELECT id, status, customer_name, total, created_at FROM orders WHERE admin_chat_id = ? ORDER BY CASE WHEN status IN ('delivered','rejected') THEN 1 ELSE 0 END, created_at DESC LIMIT 20"
    ).bind(String(chatId)).all();
    rows = (result && result.results) || [];
  } catch (error) {
    console.error("admin order list failed", JSON.stringify({errorName:(error && error.name) || "Error"}));
  }
  const keyboard = [];
  const active = rows.filter((o) => o.status !== "delivered" && o.status !== "rejected");
  const previous = rows.filter((o) => o.status === "delivered" || o.status === "rejected");
  const add = (title, items) => {
    if (!items.length) return;
    keyboard.push([{text:title, callback_data:"alist"}]);
    for (const order of items) {
      const status = ADMIN_STATUS_LABELS[order.status] || "غير معروف";
      const customer = String(order.customer_name || "زبون").slice(0, 16);
      keyboard.push([{text:status + " · " + order.id + " · " + customer, callback_data:"aord:" + order.id}]);
    }
  };
  add("الطلبات الحالية", active);
  add("الطلبات السابقة", previous);
  if (!rows.length) {
    return {text:"ماكو طلبات محفوظة حالياً بقاعدة البيانات.", reply_markup:{inline_keyboard:[]}};
  }
  const nl = String.fromCharCode(10);
  return {
    text:["إدارة الطلبات","","الطلبات الحالية: " + active.length,
      "الطلبات السابقة: " + previous.length,"",
      "اختار الطلب حتى تعرض تفاصيله وتتحكم بحالته."].join(nl),
    reply_markup:{inline_keyboard:keyboard}
  };
}

async function getAdminOrder(env, chatId, orderId) {
  if (!/^[0-9A-HJKMNP-TV-Z]{6}$/.test(String(orderId))) return null;
  return env.DB.prepare(
    "SELECT id, status, customer_name, customer_phone, customer_address, area, lines_json, subtotal, delivery_fee, total, created_at, customer_chat_id, notified_status FROM orders WHERE id = ? AND admin_chat_id = ?"
  ).bind(String(orderId), String(chatId)).first();
}

function renderAdminOrder(order) {
  let items = [];
  try { items = JSON.parse(order.lines_json || "[]"); } catch { items = []; }
  const lines = [
    "تفاصيل الطلب","━━━━━━━━━━━━━━━━",
    "رمز الطلب: " + order.id,
    "الحالة: " + (ADMIN_STATUS_LABELS[order.status] || order.status),
    "","معلومات الزبون",
    "الاسم: " + (order.customer_name || "—"),
    "الهاتف: " + (order.customer_phone || "—"),
    "العنوان: " + (order.customer_address || "—"),
    "المنطقة: " + (order.area || "—"),
    "","تفاصيل المنتجات"
  ];
  for (const item of items) lines.push("• " + String(item).slice(0, 180));
  lines.push("","قيمة الطلب: " + money(Number(order.subtotal || 0)) + " د.ع");
  lines.push("التوصيل: " + money(Number(order.delivery_fee || 0)) + " د.ع");
  lines.push("الإجمالي: " + money(Number(order.total || 0)) + " د.ع");
  if (order.created_at) lines.push("التاريخ: " + String(order.created_at).slice(0, 16));
  return lines.join(String.fromCharCode(10));
}

function adminOrderKeyboard(order) {
  const id = order.id;
  const status = order.status;
  const rows = [];
  const add = (label, next) => rows.push([{text:label, callback_data:"ast:" + id + ":" + next}]);
  if (status === "new") {
    rows.push([{text:"قبول الطلب", callback_data:"ast:" + id + ":accepted"},
      {text:"رفض الطلب", callback_data:"ast:" + id + ":rejected"}]);
  } else if (status === "accepted") {
    rows.push([{text:"قيد التحضير", callback_data:"ast:" + id + ":preparing"},
      {text:"رفض الطلب", callback_data:"ast:" + id + ":rejected"}]);
  } else if (status === "preparing") {
    rows.push([{text:"جاهز للتوصيل", callback_data:"ast:" + id + ":ready"},
      {text:"رفض الطلب", callback_data:"ast:" + id + ":rejected"}]);
  } else if (status === "ready") {
    add("تم التسليم", "delivered");
  } else if (status === "rejected") {
    add("إعادة فتح الطلب", "new");
  }
  rows.push([{text:"رجوع إلى قائمة الطلبات", callback_data:"alist"}]);
  return {inline_keyboard:rows};
}

async function syncCustomerOrderStatus(env, order) {
  if (!customerBotEnabled(env) || !order || !order.customer_chat_id || !env.TELEGRAM_CUSTOMER_BOT_TOKEN) return false;
  const terminal = order.status === "delivered" || order.status === "rejected";
  const text = renderCustomerOrderCard(order);
  const markup = terminal ? {inline_keyboard:[]} : customerOrderKeyboard(order.id);
  const oldId = Number(order.notified_status);
  if (Number.isInteger(oldId) && oldId > 0) {
    const edit = await telegram(env, "editMessageText", {
      chat_id: order.customer_chat_id, message_id: oldId,
      text, parse_mode:"HTML", reply_markup:markup, disable_web_page_preview:true
    }, env.TELEGRAM_CUSTOMER_BOT_TOKEN);
    if (edit.ok) return true;
  }
  const sent = await replyCustomer(env, order.customer_chat_id, text, markup, "HTML");
  if (!sent || !sent.ok || !sent.data || !sent.data.result) return false;
  await env.DB.prepare("UPDATE orders SET notified_status = ? WHERE id = ? AND customer_chat_id = ?")
    .bind(String(sent.data.result.message_id), order.id, String(order.customer_chat_id)).run();
  return true;
}

async function handleAdminMessage(env, message) {
  if (!customerBotEnabled() || !dbReady(env)) return;
  const adminIds = String(env.TELEGRAM_ADMIN_IDS || "").split(",").map((value) => value.trim()).filter(Boolean);
  if (String(message.chat && message.chat.id) !== String(env.TELEGRAM_CHAT_ID) || !adminIds.includes(String(message.from && message.from.id))) return;

  const repliedTo = message.reply_to_message;
  if (!repliedTo) return;

  const text = typeof message.text === "string" ? message.text.trim() : "";
  if (!text) return;

  try {
    let conv = await env.DB.prepare("SELECT * FROM conversations WHERE card_chat_id = ? AND card_message_id = ?")
      .bind(String(message.chat.id), repliedTo.message_id).first();

    if (!conv) {
      const viaNotification = await env.DB.prepare("SELECT conversation_id FROM messages WHERE telegram_message_id = ? AND direction = 'out' AND sender_type = 'system'")
        .bind(repliedTo.message_id).first();

      if (viaNotification) {
        conv = await env.DB.prepare("SELECT * FROM conversations WHERE id = ?").bind(viaNotification.conversation_id).first();
      }
    }

    if (!conv) return;

    const sent = await telegram(env, "sendMessage", {
      chat_id: conv.customer_chat_id,
      text,
      disable_web_page_preview: true
    }, env.TELEGRAM_CUSTOMER_BOT_TOKEN);

    if (!sent.ok) return;

    await env.DB.prepare("INSERT INTO messages (conversation_id, direction, sender_type, sender_id, body, kind, telegram_message_id, created_at) VALUES (?, 'out', 'admin', ?, ?, 'text', ?, ?)")
      .bind(conv.id, String((message.from && message.from.id) || ""), text, sent.data && sent.data.result ? sent.data.result.message_id : null, isoNow()).run();

    await env.DB.prepare("UPDATE conversations SET unread_count = 0, needs_admin = 0, human_mode = 1, acknowledged_at = ?, last_outbound_at = ?, state_version = state_version + 1, updated_at = ? WHERE id = ?")
      .bind(isoNow(), isoNow(), isoNow(), conv.id).run();

    await refreshCustomerCard(env, conv.id);
  } catch {
    // reply routing must never throw
  }
}

async function syncAdminWebhook(env) {
  try {
    await telegram(env, "setWebhook", {
      url: "https://dolma-orders.bblaock.workers.dev/telegram/webhook",
      secret_token: env.TELEGRAM_WEBHOOK_SECRET,
      allowed_updates: ["callback_query", "message"]
    });
  } catch {
    // idempotent; retried on the next tick
  }
}

async function scheduledSync(env) {
  await syncAdminWebhook(env);

  if (!customerBotEnabled(env)) {
    await disableCustomerWebhook(env);
    return;
  }

  try {
    await syncCustomerWebhook(env);
  } catch {
    // customer bot sync is isolated from admin order delivery
  }

  try {
    const info = await telegramGet(env, "getWebhookInfo", env.TELEGRAM_CUSTOMER_BOT_TOKEN);
    const r = (info.ok && info.result) ? info.result : {};
    const url = typeof r.url === "string" ? r.url : "";

    if (info.ok && url === CUSTOMER_WEBHOOK_TARGET) {
      return;
    }

    await telegram(env, "sendMessage", {
      chat_id: env.TELEGRAM_CHAT_ID,
      text: "⚠️ مزامنة ويبهوك بوت العملاء\nurl: " + (url || "(لا يوجد)"),
      disable_web_page_preview: true
    });
  } catch {
    // never throw from the scheduled handler
  }
}

async function syncCustomerWebhook(env) {
  if (!env.TELEGRAM_CUSTOMER_BOT_TOKEN || !env.TELEGRAM_CUSTOMER_WEBHOOK_SECRET) {
    return false;
  }

  try {
    const info = await telegramGet(env, "getWebhookInfo", env.TELEGRAM_CUSTOMER_BOT_TOKEN);

    if (!info.ok || !info.result) {
      console.error("customer getWebhookInfo failed", JSON.stringify({
        status: info.status,
        description: info.description
      }));
      return true;
    }

    const current = typeof info.result.url === "string" ? info.result.url : "";
    const allowed = Array.isArray(info.result.allowed_updates) ? info.result.allowed_updates : [];
    const hasRequiredUpdates = allowed.includes("message") && allowed.includes("callback_query");

    if (current === CUSTOMER_WEBHOOK_TARGET && hasRequiredUpdates) {
      return false;
    }

    if (current !== "") {
      console.error("customer webhook pointed elsewhere; enforcing correct target");
    }

    const set = await telegram(env, "setWebhook", {
      url: CUSTOMER_WEBHOOK_TARGET,
      secret_token: env.TELEGRAM_CUSTOMER_WEBHOOK_SECRET,
      allowed_updates: ["message", "callback_query"]
    }, env.TELEGRAM_CUSTOMER_BOT_TOKEN);

    if (!set.ok) {
      console.error("customer setWebhook failed", JSON.stringify({
        status: set.status,
        description: set.description
      }));
      return true;
    }

    return false;
  } catch (error) {
    console.error("syncCustomerWebhook threw", JSON.stringify({
      errorName: (error && error.name) || "Error"
    }));
    return true;
  }
}

async function disableCustomerWebhook(env) {
  const token = env && env.TELEGRAM_CUSTOMER_BOT_TOKEN;
  if (!token) return;

  try {
    // Remove any webhook attached to the customer bot without deleting the bot or dropping queued updates.
    const deleted = await telegram(env, "deleteWebhook", {
      drop_pending_updates: false
    }, token);

    if (!deleted.ok) {
      console.error("customer webhook disable failed", JSON.stringify({
        status: deleted.status,
        description: deleted.description
      }));
    }
  } catch (error) {
    console.error("customer webhook disable threw", JSON.stringify({
      errorName: (error && error.name) || "Error"
    }));
  }
}

/*
 * Admin Inbox API — integration module for dolma-orders Worker.
 * This is intentionally kept separate from the live Worker source until reviewed.
 *
 * Integration points:
 * 1) Add: if (url.pathname.startsWith("/admin-inbox/api/")) return handleAdminInboxApi(request, env, origin, url);
 *    before the existing order handler.
 * 2) Extend the existing OPTIONS allow-headers with X-Telegram-Init-Data and methods GET, POST, OPTIONS.
 * 3) Keep the existing isAllowedOrigin(origin) check; the production app is hosted at dollma.pages.dev.
 * 4) Change ensureConversation() conflict update to reopen a conversation on a new inbound message.
 * 5) In recordCustomerInbound(), set acknowledged_at = NULL when unread_count increments.
 */

const ADMIN_INBOX_MAX_AGE_SECONDS = 86400;
const ADMIN_INBOX_PAGE_SIZE = 30;
const ADMIN_INBOX_MESSAGE_PAGE_SIZE = 50;

function adminInboxJson(data, status = 200, origin = "") {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, private",
    "Vary": "Origin"
  };
  if (origin && isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return new Response(JSON.stringify(data), { status, headers });
}

async function adminInboxHmac(keyBytes, message) {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)));
}

function adminInboxHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function adminInboxSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifyAdminMiniApp(request, env) {
  const initData = request.headers.get("X-Telegram-Init-Data") || "";
  const token = env.TELEGRAM_BOT_TOKEN;
  if (!initData || !token || initData.length > 8192) return null;

  let params;
  try {
    params = new URLSearchParams(initData);
  } catch {
    return null;
  }

  const suppliedHash = params.get("hash") || "";
  const authDate = Number(params.get("auth_date") || 0);
  const userRaw = params.get("user") || "";
  if (!/^[a-f0-9]{64}$/i.test(suppliedHash) || !Number.isInteger(authDate) || !userRaw) return null;

  const now = Math.floor(Date.now() / 1000);
  if (authDate > now + 60 || now - authDate > ADMIN_INBOX_MAX_AGE_SECONDS) return null;

  params.delete("hash");
  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => key + "=" + value)
    .join("\n");

  const secretKey = await adminInboxHmac(new TextEncoder().encode("WebAppData"), token);
  const calculatedHash = adminInboxHex(await adminInboxHmac(secretKey, dataCheckString));
  if (!adminInboxSafeEqual(calculatedHash, suppliedHash.toLowerCase())) return null;

  let user;
  try {
    user = JSON.parse(userRaw);
  } catch {
    return null;
  }
  if (!user || !Number.isSafeInteger(Number(user.id)) || Number(user.id) <= 0) return null;

  const adminIds = String(env.TELEGRAM_ADMIN_IDS || "")
    .split(",").map((value) => value.trim()).filter(Boolean);
  if (!adminIds.includes(String(user.id))) return null;

  return { id: String(user.id), first_name: String(user.first_name || "").slice(0, 80) };
}

function adminInboxCursorEncode(value) {
  return btoa(unescape(encodeURIComponent(JSON.stringify(value))));
}

function adminInboxCursorDecode(value) {
  if (!value || value.length > 500) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(escape(atob(value))));
    if (!parsed || typeof parsed.updated_at !== "string" || !Number.isInteger(parsed.id)) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function handleAdminInboxApi(request, env, origin, url) {
  const baseHeaders = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Telegram-Init-Data",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };

  if (!isAllowedOrigin(origin)) return new Response("Forbidden", { status: 403 });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: baseHeaders });
  if (!["GET", "POST"].includes(request.method)) return adminInboxJson({ ok: false, error: "Method not allowed" }, 405, origin);
  if (!dbReady(env)) return adminInboxJson({ ok: false, error: "Database unavailable" }, 503, origin);

  const admin = await verifyAdminMiniApp(request, env);
  if (!admin) return adminInboxJson({ ok: false, error: "افتح مركز المحادثات من بوت الإدارة وبحساب مسؤول مخوّل." }, 401, origin);

  try {
    if (url.pathname === "/admin-inbox/api/summary" && request.method === "GET") {
      const row = await env.DB.prepare(
        "SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'open' AND needs_admin = 1 THEN 1 ELSE 0 END) AS needs_reply, SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open, SUM(CASE WHEN status IN ('closed','archived') THEN 1 ELSE 0 END) AS closed FROM conversations"
      ).first();
      return adminInboxJson({ ok: true, summary: {
        total: Number(row?.total || 0),
        needs_reply: Number(row?.needs_reply || 0),
        open: Number(row?.open || 0),
        closed: Number(row?.closed || 0)
      } }, 200, origin);
    }

    if (url.pathname === "/admin-inbox/api/conversations" && request.method === "GET") {
      const filter = url.searchParams.get("filter") || "needs_reply";
      const search = (url.searchParams.get("search") || "").trim().slice(0, 100);
      const cursor = adminInboxCursorDecode(url.searchParams.get("cursor") || "");
      const where = [];
      const values = [];

      if (filter === "needs_reply") where.push("c.status = 'open' AND c.needs_admin = 1");
      else if (filter === "open") where.push("c.status = 'open'");
      else if (filter === "closed") where.push("c.status IN ('closed','archived')");
      else if (filter !== "all") return adminInboxJson({ ok: false, error: "Invalid filter" }, 400, origin);

      if (search) {
        const like = "%" + search.replace(/[\\%_]/g, "\\$&") + "%";
        where.push("(c.customer_name LIKE ? ESCAPE '\\' OR c.customer_username LIKE ? ESCAPE '\\' OR c.customer_chat_id LIKE ? OR EXISTS (SELECT 1 FROM orders o WHERE o.customer_chat_id = c.customer_chat_id AND (o.id LIKE ? OR o.customer_phone LIKE ?)))");
        values.push(like, like, like, like, like);
      }

      const whereSql = where.length ? " WHERE " + where.join(" AND ") : "";
      const countRow = await env.DB.prepare("SELECT COUNT(*) AS total FROM conversations c" + whereSql).bind(...values).first();
      const pageWhere = [...where];
      const pageValues = [...values];
      if (cursor) {
        pageWhere.push("(c.updated_at < ? OR (c.updated_at = ? AND c.id < ?))");
        pageValues.push(cursor.updated_at, cursor.updated_at, cursor.id);
      }

      const result = await env.DB.prepare(
        "SELECT c.id, c.customer_name, c.customer_username, c.status, c.unread_count, c.needs_admin, c.updated_at, " +
        "(SELECT m.body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message, " +
        "(SELECT m.direction FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_direction, " +
        "(SELECT m.created_at FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message_at " +
        "FROM conversations c" + (pageWhere.length ? " WHERE " + pageWhere.join(" AND ") : "") +
        " ORDER BY c.updated_at DESC, c.id DESC LIMIT " + (ADMIN_INBOX_PAGE_SIZE + 1)
      ).bind(...pageValues).all();

      const rows = (result?.results || []);
      const hasMore = rows.length > ADMIN_INBOX_PAGE_SIZE;
      if (hasMore) rows.pop();
      const last = rows[rows.length - 1];
      return adminInboxJson({ ok: true, total: Number(countRow?.total || 0), items: rows.map((row) => ({
        id: row.id,
        customer_name: row.customer_name,
        customer_username: row.customer_username,
        status: row.status,
        unread_count: Number(row.unread_count || 0),
        needs_reply: row.status === "open" && Number(row.needs_admin || 0) === 1,
        last_message: row.last_message || "",
        last_direction: row.last_direction || "",
        last_message_at: row.last_message_at || row.updated_at
      })), has_more: hasMore, next_cursor: hasMore && last ? adminInboxCursorEncode({ updated_at: last.updated_at, id: last.id }) : null }, 200, origin);
    }

    const mediaPrefix = "/admin-inbox/api/media/";
    if (url.pathname.startsWith(mediaPrefix) && request.method === "GET") {
      const mediaId = Number(url.pathname.slice(mediaPrefix.length));
      if (!Number.isSafeInteger(mediaId) || mediaId < 1 || String(mediaId) !== url.pathname.slice(mediaPrefix.length)) return adminInboxJson({ ok: false, error: "معرّف الملف غير صالح." }, 400, origin);
      if (!env.TELEGRAM_CUSTOMER_BOT_TOKEN) return adminInboxJson({ ok: false, error: "بوت الزبائن غير مهيأ." }, 503, origin);
      const media = await env.DB.prepare("SELECT file_id, mime_type FROM messages WHERE id = ? AND file_id IS NOT NULL").bind(mediaId).first();
      if (!media?.file_id) return adminInboxJson({ ok: false, error: "الملف غير موجود." }, 404, origin);
      const token = env.TELEGRAM_CUSTOMER_BOT_TOKEN;
      const infoResponse = await fetch("https://api.telegram.org/bot" + token + "/getFile?file_id=" + encodeURIComponent(media.file_id));
      const info = await infoResponse.json().catch(() => null);
      const filePath = info?.ok && typeof info.result?.file_path === "string" ? info.result.file_path : "";
      if (!filePath || filePath.includes("..") || filePath.startsWith("/")) return adminInboxJson({ ok: false, error: "تعذر جلب الملف من تيليگرام." }, 502, origin);
      const fileResponse = await fetch("https://api.telegram.org/file/bot" + token + "/" + filePath);
      if (!fileResponse.ok || !fileResponse.body) return adminInboxJson({ ok: false, error: "تعذر تحميل الملف." }, 502, origin);
      const mime = ["image/jpeg", "image/png", "image/webp"].includes(String(media.mime_type || "").toLowerCase()) ? media.mime_type : "image/jpeg";
      return new Response(fileResponse.body, { status: 200, headers: { "Content-Type": mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Disposition": "inline", "Access-Control-Allow-Origin": origin, "Vary": "Origin" } });
    }
    const match = url.pathname.match(/^\/admin-inbox\/api\/conversations\/(\d+)(?:\/(reply|status|photo))?$/);
    if (match) {
      const conversationId = Number(match[1]);
      const action = match[2] || "";
      const conversation = await env.DB.prepare("SELECT * FROM conversations WHERE id = ?").bind(conversationId).first();
      if (!conversation) return adminInboxJson({ ok: false, error: "المحادثة غير موجودة." }, 404, origin);

      if (!action && request.method === "GET") {
        const now = new Date().toISOString();
        await env.DB.prepare("UPDATE conversations SET unread_count = 0, acknowledged_at = ?, updated_at = ? WHERE id = ?")
          .bind(now, now, conversationId).run();
        const beforeRaw = url.searchParams.get("before_id");
        const beforeId = beforeRaw === null ? null : Number(beforeRaw);
        if (beforeRaw !== null && (!Number.isSafeInteger(beforeId) || beforeId < 1)) return adminInboxJson({ ok: false, error: "معرّف الرسالة غير صالح." }, 400, origin);
        const messages = await env.DB.prepare("SELECT id, direction, sender_type, body, kind, file_id, file_name, mime_type, file_size, created_at, delivered FROM messages WHERE conversation_id = ? AND (? IS NULL OR id < ?) ORDER BY id DESC LIMIT " + (ADMIN_INBOX_MESSAGE_PAGE_SIZE + 1)).bind(conversationId, beforeId, beforeId).all();
        const messageRows = messages?.results || [];
        const hasMoreMessages = messageRows.length > ADMIN_INBOX_MESSAGE_PAGE_SIZE;
        if (hasMoreMessages) messageRows.pop();
        const nextBeforeId = hasMoreMessages && messageRows.length ? messageRows[messageRows.length - 1].id : null;
        return adminInboxJson({ ok: true, conversation: {
          id: conversation.id,
          customer_name: conversation.customer_name,
          customer_username: conversation.customer_username,
          status: conversation.status,
          unread_count: 0
        }, messages: messageRows.reverse(), has_more: hasMoreMessages, next_before_id: nextBeforeId }, 200, origin);
      }

      if (action === "photo" && request.method === "POST") {
        if (!env.TELEGRAM_CUSTOMER_BOT_TOKEN) return adminInboxJson({ ok: false, error: "بوت الزبائن غير مهيأ." }, 503, origin);
        let form; try { form = await request.formData(); } catch { return adminInboxJson({ ok: false, error: "ملف الصورة غير صالح." }, 400, origin); }
        const file = form.get("photo"), requestId = Number(form.get("request_id"));
        if (!(file instanceof File) || !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size < 1 || file.size > 10 * 1024 * 1024) return adminInboxJson({ ok: false, error: "اختار صورة JPG أو PNG أو WEBP بحجم لا يتجاوز 10 ميگابايت." }, 400, origin);
        if (!Number.isSafeInteger(requestId) || requestId < 1) return adminInboxJson({ ok: false, error: "معرّف الإرسال غير صالح." }, 400, origin);
        const signature = "photo:" + String(file.name || "image").slice(0, 120) + ":" + file.size + ":" + file.type, now = new Date().toISOString();
        await env.DB.prepare("INSERT OR IGNORE INTO outbound_deliveries (update_id, conversation_id, admin_id, body, status, attempts, created_at, updated_at) VALUES (?, ?, ?, ?, 'claimed', 0, ?, ?)").bind(requestId, conversationId, admin.id, signature, now, now).run();
        const delivery = await env.DB.prepare("SELECT * FROM outbound_deliveries WHERE update_id = ?").bind(requestId).first();
        if (!delivery || Number(delivery.conversation_id) !== conversationId || String(delivery.admin_id) !== admin.id || delivery.body !== signature) return adminInboxJson({ ok: false, error: "معرّف الإرسال مستخدم لعملية مختلفة." }, 409, origin);
        if (delivery.status === "sent") return adminInboxJson({ ok: true, duplicate: true }, 200, origin);
        if (["sending", "ambiguous"].includes(delivery.status)) return adminInboxJson({ ok: false, error: "حالة إرسال الصورة غير محسومة؛ حدّث المحادثة قبل إعادة المحاولة." }, 409, origin);
        const claimed = await env.DB.prepare("UPDATE outbound_deliveries SET status = 'sending', attempts = attempts + 1, updated_at = ? WHERE update_id = ? AND status IN ('claimed','failed')").bind(now, requestId).run();
        if (!claimed.meta || claimed.meta.changes !== 1) return adminInboxJson({ ok: false, error: "الصورة قيد الإرسال بالفعل." }, 409, origin);
        let sentData;
        try { const tf = new FormData(); tf.append("chat_id", String(conversation.customer_chat_id)); tf.append("photo", file, file.name || "image"); const rr = await fetch("https://api.telegram.org/bot" + env.TELEGRAM_CUSTOMER_BOT_TOKEN + "/sendPhoto", { method: "POST", body: tf }); sentData = await rr.json().catch(() => null); if (!rr.ok || !sentData?.ok) { await env.DB.prepare("UPDATE outbound_deliveries SET status = 'failed', last_error = 'telegram_rejected', updated_at = ? WHERE update_id = ?").bind(new Date().toISOString(), requestId).run(); return adminInboxJson({ ok: false, error: "تيليگرام لم يقبل إرسال الصورة." }, 502, origin); } }
        catch { await env.DB.prepare("UPDATE outbound_deliveries SET status = 'ambiguous', last_error = 'telegram_transport_error', updated_at = ? WHERE update_id = ?").bind(new Date().toISOString(), requestId).run(); return adminInboxJson({ ok: false, error: "تعذر تأكيد إرسال الصورة؛ افحص المحادثة قبل إعادة المحاولة." }, 502, origin); }
        const sentMessage = sentData?.result, sentPhoto = Array.isArray(sentMessage?.photo) ? sentMessage.photo[sentMessage.photo.length - 1] : null;
        if (!sentPhoto?.file_id) { await env.DB.prepare("UPDATE outbound_deliveries SET status = 'ambiguous', last_error = 'telegram_missing_file_id', updated_at = ? WHERE update_id = ?").bind(new Date().toISOString(), requestId).run(); return adminInboxJson({ ok: false, error: "أُرسلت الصورة لكن تيليگرام لم يرجع معرّف الملف؛ راجع المحادثة." }, 502, origin); }
        const sentAt = new Date().toISOString();
        try { await env.DB.batch([
          env.DB.prepare("INSERT INTO messages (conversation_id, direction, sender_type, sender_id, body, kind, file_id, file_unique_id, file_name, mime_type, file_size, delivered, telegram_message_id, created_at) VALUES (?, 'out', 'admin', ?, '[photo]', 'photo', ?, ?, ?, ?, ?, 1, ?, ?)").bind(conversationId, admin.id, sentPhoto.file_id, sentPhoto.file_unique_id || null, String(file.name || "image").slice(0, 180), file.type, file.size, sentMessage.message_id || null, sentAt),
          env.DB.prepare("UPDATE conversations SET unread_count = 0, needs_admin = 0, human_mode = 1, last_outbound_at = ?, acknowledged_at = ?, status = 'open', state_version = state_version + 1, updated_at = ? WHERE id = ?").bind(sentAt, sentAt, sentAt, conversationId),
          env.DB.prepare("UPDATE outbound_deliveries SET status = 'sent', telegram_message_id = ?, updated_at = ? WHERE update_id = ?").bind(sentMessage.message_id || null, sentAt, requestId)
        ]); } catch { await env.DB.prepare("UPDATE outbound_deliveries SET status = 'ambiguous', last_error = 'database_commit_failed_after_send', updated_at = ? WHERE update_id = ?").bind(new Date().toISOString(), requestId).run(); return adminInboxJson({ ok: false, error: "وصلت الصورة على الأغلب لكن تعذر حفظ سجلها؛ لا تعيد إرسالها قبل مراجعة المحادثة." }, 502, origin); }
        return adminInboxJson({ ok: true }, 200, origin);
      }

      if (action === "reply" && request.method === "POST") {
        let body;
        try { body = await request.json(); } catch { return adminInboxJson({ ok: false, error: "بيانات غير صالحة." }, 400, origin); }
        const text = typeof body.text === "string" ? body.text.trim() : "";
        const requestId = Number(body.request_id);
        if (!text || text.length > 3500) return adminInboxJson({ ok: false, error: "اكتب رسالة من 1 إلى 3500 حرف." }, 400, origin);
        if (!Number.isSafeInteger(requestId) || requestId < 1) return adminInboxJson({ ok: false, error: "معرّف الإرسال غير صالح." }, 400, origin);
        if (!env.TELEGRAM_CUSTOMER_BOT_TOKEN) return adminInboxJson({ ok: false, error: "بوت الزبائن غير مهيأ." }, 503, origin);

        await env.DB.prepare(
          "INSERT OR IGNORE INTO outbound_deliveries (update_id, conversation_id, admin_id, body, status, attempts, created_at, updated_at) VALUES (?, ?, ?, ?, 'claimed', 0, ?, ?)"
        ).bind(requestId, conversationId, admin.id, text, new Date().toISOString(), new Date().toISOString()).run();
        const delivery = await env.DB.prepare("SELECT * FROM outbound_deliveries WHERE update_id = ?").bind(requestId).first();
        if (!delivery || Number(delivery.conversation_id) !== conversationId || String(delivery.admin_id) !== admin.id || delivery.body !== text) {
          return adminInboxJson({ ok: false, error: "معرّف الإرسال مستخدم لعملية مختلفة." }, 409, origin);
        }
        if (delivery.status === "sent") return adminInboxJson({ ok: true, duplicate: true }, 200, origin);
        if (delivery.status === "sending" || delivery.status === "ambiguous") {
          return adminInboxJson({ ok: false, error: "حالة الإرسال غير محسومة؛ حدّث المحادثة قبل إعادة المحاولة." }, 409, origin);
        }
        const claimed = await env.DB.prepare(
          "UPDATE outbound_deliveries SET status = 'sending', attempts = attempts + 1, updated_at = ? WHERE update_id = ? AND status IN ('claimed','failed')"
        ).bind(new Date().toISOString(), requestId).run();
        if (!claimed.meta || claimed.meta.changes !== 1) return adminInboxJson({ ok: false, error: "الرسالة قيد الإرسال بالفعل." }, 409, origin);

        let sent;
        try {
          sent = await telegram(env, "sendMessage", {
            chat_id: conversation.customer_chat_id,
            text,
            disable_web_page_preview: true
          }, env.TELEGRAM_CUSTOMER_BOT_TOKEN);
        } catch {
          await env.DB.prepare("UPDATE outbound_deliveries SET status = 'ambiguous', last_error = 'telegram_transport_error', updated_at = ? WHERE update_id = ?")
            .bind(new Date().toISOString(), requestId).run();
          return adminInboxJson({ ok: false, error: "تعذر تأكيد وصول الرسالة. افحص المحادثة قبل إعادة الإرسال." }, 502, origin);
        }
        if (!sent?.ok) {
          await env.DB.prepare("UPDATE outbound_deliveries SET status = 'failed', last_error = 'telegram_rejected', updated_at = ? WHERE update_id = ?")
            .bind(new Date().toISOString(), requestId).run();
          return adminInboxJson({ ok: false, error: "تيليگرام لم يقبل إرسال الرسالة." }, 502, origin);
        }

        const now = new Date().toISOString();
        try {
          await env.DB.batch([
            env.DB.prepare("INSERT INTO messages (conversation_id, direction, sender_type, sender_id, body, kind, delivered, telegram_message_id, created_at) VALUES (?, 'out', 'admin', ?, ?, 'text', 1, ?, ?)")
              .bind(conversationId, admin.id, text, sent.data?.result?.message_id || null, now),
            env.DB.prepare("UPDATE conversations SET unread_count = 0, needs_admin = 0, human_mode = 1, last_outbound_at = ?, acknowledged_at = ?, status = 'open', state_version = state_version + 1, updated_at = ? WHERE id = ?")
              .bind(now, now, now, conversationId),
            env.DB.prepare("UPDATE outbound_deliveries SET status = 'sent', telegram_message_id = ?, updated_at = ? WHERE update_id = ?")
              .bind(sent.data?.result?.message_id || null, now, requestId)
          ]);
        } catch {
          await env.DB.prepare("UPDATE outbound_deliveries SET status = 'ambiguous', last_error = 'database_commit_failed_after_send', updated_at = ? WHERE update_id = ?")
            .bind(new Date().toISOString(), requestId).run();
          return adminInboxJson({ ok: false, error: "وصلت الرسالة على الأغلب لكن تعذر حفظ سجلها؛ لا تعيد إرسالها قبل مراجعة المحادثة." }, 502, origin);
        }
        return adminInboxJson({ ok: true }, 200, origin);
      }

      if (action === "status" && request.method === "POST") {
        let body;
        try { body = await request.json(); } catch { return adminInboxJson({ ok: false, error: "بيانات غير صالحة." }, 400, origin); }
        const status = body.status;
        if (!["open", "closed", "archived"].includes(status)) return adminInboxJson({ ok: false, error: "حالة غير صالحة." }, 400, origin);
        const now = new Date().toISOString();
        await env.DB.prepare("UPDATE conversations SET status = ?, human_mode = 0, needs_admin = CASE WHEN ? IN ('closed','archived') THEN 0 ELSE needs_admin END, archived_at = ?, updated_at = ?, state_version = state_version + 1 WHERE id = ?")
          .bind(status, status, status === "archived" ? now : null, now, conversationId).run();
        return adminInboxJson({ ok: true, status }, 200, origin);
      }
    }

    return adminInboxJson({ ok: false, error: "Not found" }, 404, origin);
  } catch (error) {
    console.error("admin inbox API failed", JSON.stringify({ errorName: error?.name || "Error" }));
    return adminInboxJson({ ok: false, error: "صار خطأ غير متوقع. حاول مرة ثانية." }, 500, origin);
  }
}


export default {
  async fetch(request, env, ctx) {
    if (customerBotEnabled(env) && ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(syncCustomerWebhook(env));
    }

    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);

    if (url.pathname.startsWith("/admin-inbox/api/")) {
      if (!customerBotEnabled()) {
        return new Response("Customer Telegram messaging disabled", { status: 410 });
      }
      return handleAdminInboxApi(request, env, origin, url);
    }

    if (url.pathname === "/catalog" && request.method !== "OPTIONS") {
      if (!isAllowedOrigin(origin)) return jsonResponse({ ok: false, error: "Forbidden" }, 403, origin);
      return listCatalog(request, env, origin);
    }

async function handleReorderDraft(request, env, origin) {
  if (request.method !== "POST") return jsonResponse({ ok: false, error: "Method not allowed" }, 405, origin);
  if (!isAllowedOrigin(origin)) return jsonResponse({ ok: false, error: "Forbidden" }, 403, origin);
  if (!dbReady(env)) return jsonResponse({ ok: false, error: "Service unavailable" }, 503, origin);
  const identity = await resolveOrderCustomer(request, env);
  if (identity.error) return jsonResponse({ ok: false, error: identity.error }, identity.status, origin);
  if (!identity.customerId) return jsonResponse({ ok: false, error: "سجّل دخولك حتى تعيد الطلب." }, 401, origin);
  let body;
  try { body = await request.json(); } catch { return jsonResponse({ ok: false, error: "بيانات غير صالحة." }, 400, origin); }
  const sourceOrderId = String(body?.sourceOrderId || "").trim().toUpperCase();
  if (!/^[0-9A-HJKMNP-TV-Z]{6}$/.test(sourceOrderId)) return jsonResponse({ ok: false, error: "رقم الطلب الأصلي غير صالح." }, 400, origin);
  try {
    const rateKey = "reorder-draft:" + await sha256Hex(identity.customerId);
    if (await bumpRateKey(env, rateKey, 60 * 60 * 1000) > 5) return jsonResponse({ ok: false, error: "وصلت للحد المسموح لإعادة الطلب. حاول بعد ساعة." }, 429, origin);
    const source = await env.DB.prepare(
      "SELECT id, status, customer_name, customer_phone, customer_address, area, lines_json, delivery_fee FROM orders WHERE id = ? AND customer_id = ?"
    ).bind(sourceOrderId, identity.customerId).first();
    if (!source) return jsonResponse({ ok: false, error: "الطلب الأصلي غير موجود بحسابك." }, 404, origin);
    if (!["delivered", "rejected"].includes(String(source.status))) return jsonResponse({ ok: false, error: "إعادة الطلب متاحة للطلبات المستلمة أو المرفوضة فقط." }, 409, origin);
    let oldLines;
    try { oldLines = JSON.parse(source.lines_json || "[]"); } catch { oldLines = null; }
    if (!Array.isArray(oldLines) || !oldLines.length || oldLines.length > 25 || oldLines.some(line => typeof line !== "string")) {
      return jsonResponse({ ok: false, error: "تفاصيل الطلب القديم غير مكتملة، ما نكدر نعيده تلقائياً." }, 409, origin);
    }
    const fee = Number(source.delivery_fee);
    if (![3000, 5000].includes(fee)) return jsonResponse({ ok: false, error: "أجور توصيل الطلب القديم غير صالحة. تواصل ويانه لإعادة الطلب." }, 409, origin);
    const catalog = await env.DB.prepare(
      "SELECT p.product_id, p.name, p.detail, p.price FROM products p INNER JOIN categories c ON c.id = p.category WHERE p.active = 1 AND c.active = 1"
    ).all();
    const products = catalog?.results || [];
    const items = [], lines = [];
    let subtotal = 0;
    for (const oldLine of oldLines) {
      const splitAt = oldLine.lastIndexOf(" × ");
      if (splitAt < 1) return jsonResponse({ ok: false, error: "تعذر قراءة أحد أصناف الطلب القديم." }, 409, origin);
      const productLabel = oldLine.slice(0, splitAt);
      const quantityMatch = oldLine.slice(splitAt + 3).match(/^([1-9]\d?)\s*=/);
      if (!quantityMatch) return jsonResponse({ ok: false, error: "كمية أحد الأصناف بالطلب القديم غير واضحة." }, 409, origin);
      const quantity = Number(quantityMatch[1]);
      const product = products.find(row => String(row.name || "") + (row.detail ? " (" + String(row.detail) + ")" : "") === productLabel);
      if (!product) return jsonResponse({ ok: false, error: "أحد أصناف الطلب القديم لم يعد متاحاً: " + productLabel + ". ما أنشأنا طلباً جديداً." }, 409, origin);
      const unitPrice = Number(product.price), amount = unitPrice * quantity;
      if (!Number.isSafeInteger(unitPrice) || unitPrice < 100 || unitPrice > 10000000 || !Number.isSafeInteger(amount) || !Number.isSafeInteger(subtotal + amount)) {
        return jsonResponse({ ok: false, error: "سعر أحد الأصناف الحالي غير صالح." }, 409, origin);
      }
      subtotal += amount;
      items.push({ id: String(product.product_id), qty: quantity });
      lines.push(String(product.name) + (product.detail ? " (" + String(product.detail) + ")" : "") + " × " + quantity + " = " + money(amount) + " د.ع");
    }
    const total = subtotal + fee, orderCode = await allocateOrderCode(env);
    const storedLines = JSON.stringify({ version: 1, lines, items, sourceOrderId, subtotal, deliveryFee: fee, total });
    await env.DB.prepare(
      "INSERT INTO order_reorder_drafts (id, customer_id, source_order_id, customer_name, customer_phone, customer_address, area, draft_json, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)"
    ).bind(orderCode, identity.customerId, sourceOrderId, String(source.customer_name || ""), String(source.customer_phone || ""),
      String(source.customer_address || ""), String(source.area || ""), storedLines, isoNow()).run();
    const message = formatOrderMessage({
      code: orderCode, name: String(source.customer_name || ""), phone: String(source.customer_phone || ""),
      address: String(source.customer_address || ""), area: String(source.area || ""), lines, subtotal,
      deliveryFee: fee, total, reorderFrom: sourceOrderId
    });
    return jsonResponse({ ok: true, orderId: orderCode, orderMessage: message }, 200, origin);
  } catch (error) {
    console.error("reorder draft failed", JSON.stringify({ errorName: (error && error.name) || "Error" }));
    return jsonResponse({ ok: false, error: "تعذر تجهيز إعادة الطلب حالياً. حاول مرة ثانية." }, 503, origin);
  }
}

async function handleReorderConfirm(request, env, origin) {
  if (request.method !== "POST") return jsonResponse({ ok: false, error: "Method not allowed" }, 405, origin);
  if (!isAllowedOrigin(origin)) return jsonResponse({ ok: false, error: "Forbidden" }, 403, origin);
  const previewOnly = env.PREVIEW_ONLY === true || env.PREVIEW_ONLY === "true";
  if (!dbReady(env) || (!previewOnly && (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID))) return jsonResponse({ ok: false, error: "خدمة تأكيد الطلب غير متاحة حالياً." }, 503, origin);
  const identity = await resolveOrderCustomer(request, env);
  if (identity.error) return jsonResponse({ ok: false, error: identity.error }, identity.status, origin);
  if (!identity.customerId) return jsonResponse({ ok: false, error: "سجّل دخولك أولاً." }, 401, origin);
  let body;
  try { body = await request.json(); } catch { return jsonResponse({ ok: false, error: "بيانات غير صالحة." }, 400, origin); }
  const orderId = String(body?.orderId || "").trim().toUpperCase();
  if (!/^[0-9A-HJKMNP-TV-Z]{6}$/.test(orderId)) return jsonResponse({ ok: false, error: "رقم الطلب غير صالح." }, 400, origin);
  try {
    const draft = await env.DB.prepare(
      "SELECT id, customer_id, source_order_id, customer_name, customer_phone, customer_address, area, draft_json, status, created_at FROM order_reorder_drafts WHERE id = ? AND customer_id = ?"
    ).bind(orderId, identity.customerId).first();
    if (!draft) return jsonResponse({ ok: false, error: "مسودة إعادة الطلب غير موجودة." }, 404, origin);
    if (draft.status === "confirmed") return jsonResponse({ ok: true, alreadyConfirmed: true, message: "الطلب مؤكد ومسجل مسبقاً." }, 200, origin);
    if (draft.status === "notification_uncertain") return jsonResponse({ ok: true, deliveryUncertain: true, message: "الطلب مسجل، لكن وصول إشعار الإدارة غير مؤكد. لا تعيد التأكيد؛ تواصل ويانه." }, 200, origin);
    if (draft.status !== "pending") return jsonResponse({ ok: false, error: "هذه المسودة لم تعد بانتظار التأكيد." }, 409, origin);
    const createdAt = Date.parse(draft.created_at || "");
    if (!Number.isFinite(createdAt) || Date.now() - createdAt > 15 * 60 * 1000) {
      await env.DB.prepare("UPDATE order_reorder_drafts SET status = 'expired', updated_at = ? WHERE id = ? AND customer_id = ? AND status = 'pending'")
        .bind(isoNow(), orderId, identity.customerId).run();
      return jsonResponse({ ok: false, error: "انتهت مهلة تأكيد الطلب. أعد المحاولة من سجل الطلبات." }, 410, origin);
    }
    let stored;
    try { stored = JSON.parse(draft.draft_json || "{}"); } catch { stored = null; }
    if (!stored || stored.version !== 1 || !Array.isArray(stored.lines) || !stored.sourceOrderId) return jsonResponse({ ok: false, error: "تفاصيل إعادة الطلب غير مكتملة." }, 409, origin);
    const claim = await env.DB.prepare(
      "UPDATE order_reorder_drafts SET status = 'confirming', updated_at = ? WHERE id = ? AND customer_id = ? AND status = 'pending'"
    ).bind(isoNow(), orderId, identity.customerId).run();
    if (Number(claim?.meta?.changes || 0) !== 1) return jsonResponse({ ok: false, error: "الطلب قيد التأكيد بالفعل. حدّث سجل الطلبات." }, 409, origin);
    try {
      await env.DB.prepare(
        "INSERT INTO orders (id, status, customer_id, customer_name, customer_phone, customer_address, area, lines_json, subtotal, delivery_fee, total, admin_chat_id, admin_message_id) VALUES (?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL)"
      ).bind(orderId, identity.customerId, String(draft.customer_name || ""), String(draft.customer_phone || ""),
        String(draft.customer_address || ""), String(draft.area || ""), JSON.stringify(stored.lines),
        Number(stored.subtotal), Number(stored.deliveryFee), Number(stored.total)).run();
    } catch (error) {
      await env.DB.prepare("UPDATE order_reorder_drafts SET status = 'pending', updated_at = ? WHERE id = ? AND status = 'confirming'")
        .bind(isoNow(), orderId).run();
      throw error;
    }
    if (previewOnly) {
      await env.DB.prepare("UPDATE order_reorder_drafts SET status = 'confirmed', updated_at = ? WHERE id = ? AND status = 'confirming'")
        .bind(isoNow(), orderId).run();
      return jsonResponse({ ok: true, previewOnly: true, message: "تم اختبار التأكيد داخل المعاينة فقط. لم يُرسل أي إشعار للإدارة." }, 200, origin);
    }
    const message = formatOrderMessage({
      code: orderId, name: String(draft.customer_name || ""), phone: String(draft.customer_phone || ""),
      address: String(draft.customer_address || ""), area: String(draft.area || ""), lines: stored.lines,
      subtotal: Number(stored.subtotal), deliveryFee: Number(stored.deliveryFee),
      total: Number(stored.total), reorderFrom: String(stored.sourceOrderId)
    });
    let sent;
    try {
      sent = await telegram(env, "sendMessage", {
        chat_id: env.TELEGRAM_CHAT_ID, text: message, disable_web_page_preview: true, reply_markup: ORDER_KEYBOARD
      });
    } catch (error) {
      console.error("reorder Telegram delivery ambiguous", JSON.stringify({ errorName: (error && error.name) || "Error", orderId }));
      await env.DB.prepare("UPDATE order_reorder_drafts SET status = 'notification_uncertain', updated_at = ? WHERE id = ? AND status = 'confirming'")
        .bind(isoNow(), orderId).run();
      return jsonResponse({ ok: true, deliveryUncertain: true, message: "تم تسجيل الطلب، لكن تعذر تأكيد وصول إشعار الإدارة. لا تعيد التأكيد؛ تواصل ويانه." }, 200, origin);
    }
    if (!sent.ok) {
      await env.DB.prepare("DELETE FROM orders WHERE id = ? AND customer_id = ? AND status = 'new' AND admin_message_id IS NULL")
        .bind(orderId, identity.customerId).run();
      await env.DB.prepare("UPDATE order_reorder_drafts SET status = 'pending', updated_at = ? WHERE id = ? AND status = 'confirming'")
        .bind(isoNow(), orderId).run();
      return jsonResponse({ ok: false, error: "تعذر إرسال الطلب إلى الإدارة. تگدر تحاول التأكيد مرة ثانية." }, 502, origin);
    }
    const messageId = sent.data?.result?.message_id;
    if (Number.isInteger(messageId)) await env.DB.prepare(
      "UPDATE orders SET admin_chat_id = ?, admin_message_id = ?, updated_at = ? WHERE id = ? AND customer_id = ?"
    ).bind(String(env.TELEGRAM_CHAT_ID), messageId, isoNow(), orderId, identity.customerId).run();
    await env.DB.prepare("UPDATE order_reorder_drafts SET status = 'confirmed', updated_at = ? WHERE id = ? AND status = 'confirming'")
      .bind(isoNow(), orderId).run();
    return jsonResponse({ ok: true, message: "تم تأكيد طلبك وإرساله للإدارة." }, 200, origin);
  } catch (error) {
    console.error("reorder confirmation failed", JSON.stringify({ errorName: (error && error.name) || "Error" }));
    return jsonResponse({ ok: false, error: "تعذر تأكيد الطلب حالياً. حدّث سجل الطلبات قبل إعادة المحاولة." }, 503, origin);
  }
}

async function handleReorderCancel(request, env, origin) {
  if (request.method !== "POST") return jsonResponse({ ok: false, error: "Method not allowed" }, 405, origin);
  if (!isAllowedOrigin(origin)) return jsonResponse({ ok: false, error: "Forbidden" }, 403, origin);
  if (!dbReady(env)) return jsonResponse({ ok: false, error: "Service unavailable" }, 503, origin);
  const identity = await resolveOrderCustomer(request, env);
  if (identity.error) return jsonResponse({ ok: false, error: identity.error }, identity.status, origin);
  if (!identity.customerId) return jsonResponse({ ok: false, error: "سجّل دخولك أولاً." }, 401, origin);
  let body;
  try { body = await request.json(); } catch { return jsonResponse({ ok: false, error: "بيانات غير صالحة." }, 400, origin); }
  const orderId = String(body?.orderId || "").trim().toUpperCase();
  if (!/^[0-9A-HJKMNP-TV-Z]{6}$/.test(orderId)) return jsonResponse({ ok: false, error: "رقم الطلب غير صالح." }, 400, origin);
  try {
    const result = await env.DB.prepare("UPDATE order_reorder_drafts SET status = 'cancelled', updated_at = ? WHERE id = ? AND customer_id = ? AND status = 'pending'")
      .bind(isoNow(), orderId, identity.customerId).run();
    if (Number(result?.meta?.changes || 0) === 1) return jsonResponse({ ok: true, message: "تم إلغاء طلب الإعادة." }, 200, origin);
    const draft = await env.DB.prepare("SELECT status FROM order_reorder_drafts WHERE id = ? AND customer_id = ?")
      .bind(orderId, identity.customerId).first();
    if (!draft || draft.status === "cancelled") return jsonResponse({ ok: true, message: "تم إلغاء طلب الإعادة." }, 200, origin);
    return jsonResponse({ ok: false, error: "تم تأكيد الطلب مسبقاً أو بدأ إرساله، ما نكدر نلغيه من هنا." }, 409, origin);
  } catch (error) {
    console.error("reorder cancellation failed", JSON.stringify({ errorName: (error && error.name) || "Error" }));
    return jsonResponse({ ok: false, error: "تعذر إلغاء طلب الإعادة حالياً." }, 503, origin);
  }
}

    if (url.pathname === "/customer/orders/reorder/draft" && request.method !== "OPTIONS") return handleReorderDraft(request, env, origin);
    if (url.pathname === "/customer/orders/reorder/confirm" && request.method !== "OPTIONS") return handleReorderConfirm(request, env, origin);
    if (url.pathname === "/customer/orders/reorder/cancel" && request.method !== "OPTIONS") return handleReorderCancel(request, env, origin);

    if (url.pathname === "/customer/orders/claim" && request.method !== "OPTIONS") {
      return handleCustomerOrderClaim(request, env, origin);
    }

    if (url.pathname === "/customer/orders" && request.method !== "OPTIONS") {
      return handleCustomerOrdersLookup(request, env, origin, url);
    }

    if (url.pathname === "/telegram/webhook") {
      if (request.method !== "POST") {
        return new Response("Method not allowed", { status: 405 });
      }

      return handleTelegramWebhook(request, env);
    }

    if (url.pathname === "/telegram/customer-webhook") {
      if (!customerBotEnabled(env)) {
        return new Response("Customer bot disabled", { status: 410 });
      }
      if (request.method !== "POST") {
        return new Response("Method not allowed", { status: 405 });
      }

      return handleCustomerWebhook(request, env);
    }

    if (url.pathname === "/admin/webhook-info") {
      return handleWebhookInfo(request, env);
    }

    if (url.pathname === "/admin/customer-webhook-info") {
      if (!customerBotEnabled()) {
        return new Response("Customer bot disabled", { status: 410 });
      }
      return handleCustomerWebhookInfo(request, env);
    }

    if (request.method === "OPTIONS") {
      if (!isAllowedOrigin(origin)) {
        return new Response(null, { status: 403 });
      }

      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization, Accept",
          "Access-Control-Max-Age": "86400",
          "Vary": "Origin"
        }
      });
    }

    return handleOrder(request, env, origin, url);
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(scheduledSync(env));
  }
};
