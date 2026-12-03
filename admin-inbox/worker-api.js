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

    const match = url.pathname.match(/^\/admin-inbox\/api\/conversations\/(\d+)(?:\/(reply|status))?$/);
    if (match) {
      const conversationId = Number(match[1]);
      const action = match[2] || "";
      const conversation = await env.DB.prepare("SELECT * FROM conversations WHERE id = ?").bind(conversationId).first();
      if (!conversation) return adminInboxJson({ ok: false, error: "المحادثة غير موجودة." }, 404, origin);

      if (!action && request.method === "GET") {
        const now = new Date().toISOString();
        await env.DB.prepare("UPDATE conversations SET unread_count = 0, acknowledged_at = ?, updated_at = ? WHERE id = ?")
          .bind(now, now, conversationId).run();
        const messages = await env.DB.prepare(
          "SELECT id, direction, sender_type, body, kind, created_at, delivered FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT " + ADMIN_INBOX_MESSAGE_PAGE_SIZE
        ).bind(conversationId).all();
        return adminInboxJson({ ok: true, conversation: {
          id: conversation.id,
          customer_name: conversation.customer_name,
          customer_username: conversation.customer_username,
          status: conversation.status,
          unread_count: 0
        }, messages: (messages?.results || []).reverse() }, 200, origin);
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
            env.DB.prepare("UPDATE conversations SET unread_count = 0, needs_admin = 0, last_outbound_at = ?, acknowledged_at = ?, status = 'open', state_version = state_version + 1, updated_at = ? WHERE id = ?")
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
        await env.DB.prepare("UPDATE conversations SET status = ?, needs_admin = CASE WHEN ? IN ('closed','archived') THEN 0 ELSE needs_admin END, archived_at = ?, updated_at = ?, state_version = state_version + 1 WHERE id = ?")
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
