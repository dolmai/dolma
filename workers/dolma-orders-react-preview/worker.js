const PREVIEW_ORIGIN = "https://dolma-react-preview.pages.dev";

const PRODUCTS = {
  "dolma-0": { name: "نفر دولمة", price: 5000, detail: "يكفي لشخص" },
  "dolma-1": { name: "كيلو دولمة", price: 8000, detail: "" },
  "dolma-2": { name: "جدر صغير", price: 10000, detail: "يكفي لشخصين" },
  "dolma-3": { name: "جدر وسط", price: 15000, detail: "يكفي 3 أشخاص" },
  "dolma-4": { name: "جدر كبير – حجم عائلي", price: 25000, detail: "يكفي 5 إلى 6 أشخاص" },
  "lahanah-0": { name: "نفر لهانة", price: 5000, detail: "يكفي لشخص" },
  "lahanah-1": { name: "كيلو لهانة", price: 8000, detail: "" },
  "lahanah-2": { name: "جدر صغير لهانة", price: 10000, detail: "يكفي لشخصين" },
  "lahanah-3": { name: "جدر وسط لهانة", price: 15000, detail: "يكفي 3 أشخاص" },
  "lahanah-4": { name: "جدر كبير لهانة – حجم عائلي", price: 25000, detail: "يكفي 5 إلى 6 أشخاص" },
  "grape-0": { name: "بوكس 10 حبات", price: 5000, detail: "" },
  "grape-1": { name: "بوكس 15 حبة", price: 8000, detail: "" },
  "grape-2": { name: "بوكس 20 حبة", price: 10000, detail: "" },
  "grape-3": { name: "بوكس 30 حبة", price: 15000, detail: "" },
  "grape-4": { name: "بوكس 40 حبة", price: 20000, detail: "" },
  "grape-5": { name: "بوكس 55 حبة", price: 25000, detail: "" },
  "grape-6": { name: "بوكس 100 حبة", price: 55000, detail: "" },
  "pastries-0": { name: "فطائر الدجاج", price: 3000, detail: "5 قطع" },
  "pastries-1": { name: "فطائر الجبن", price: 3000, detail: "5 قطع" },
  "pastries-2": { name: "لحم بعجين", price: 3000, detail: "5 قطع" },
  "pastries-3": { name: "ميني بيتزا", price: 3000, detail: "5 قطع" },
  "pastries-4": { name: "فطائر نوتيلا", price: 3500, detail: "5 قطع" },
  "basbousa-0": { name: "بسبوسة بالقشطة – قالب", price: 10000, detail: "" },
  "basbousa-1": { name: "طبق بسبوسة – حجم صغير", price: 1000, detail: "" },
  "cakes-0": { name: "طبق كيك مقطع", price: 3500, detail: "" },
  "cakes-1": { name: "ميني كيك بركاني", price: 4000, detail: "" },
  "cakes-2": { name: "كيكة الدسباسيتو", price: 5000, detail: "" },
  "cakes-3": { name: "كيك شاي – قالب", price: 7000, detail: "" },
  "cakes-4": { name: "كيك اللوتس", price: 13000, detail: "" },
  "cakes-5": { name: "كيك بالنوتيلا", price: 13000, detail: "" }
};

const allowed = (origin) => { try { const url = new URL(origin); return url.protocol === "https:" && (origin === PREVIEW_ORIGIN || url.hostname.endsWith(".dolma-react-preview.pages.dev")); } catch { return false; } };
const headersFor = (origin) => ({
  "Access-Control-Allow-Origin": allowed(origin) ? origin : "null",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin"
});
const json = (data, status, origin) => Response.json(data, {
  status: status || 200,
  headers: { ...headersFor(origin), "Cache-Control": "no-store" }
});
const normalizePhone = (value) => {
  let digits = String(value || "").replace(/[^0-9]/g, "");
  if (digits.startsWith("00964")) digits = "0" + digits.slice(5);
  else if (digits.startsWith("964")) digits = "0" + digits.slice(3);
  if (/^7[0-9]{9}$/.test(digits)) digits = "0" + digits;
  return digits;
};
const sha256 = async (value) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
};
const money = (value) => Number(value || 0).toLocaleString("en-US");

async function applyRateLimit(db, key, limit) {
  const row = await db.prepare("SELECT count FROM customer_rate WHERE chat_id = ?").bind(key).first();
  if (Number(row?.count || 0) >= limit) return false;
  await db.prepare(
    "INSERT INTO customer_rate(chat_id, window_start, count) VALUES(?, ?, 1) " +
    "ON CONFLICT(chat_id) DO UPDATE SET count = customer_rate.count + 1, window_start = excluded.window_start"
  ).bind(key, new Date().toISOString()).run();
  return true;
}

async function createPreviewOrder(request, env, origin) {
  if (request.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405, origin);
  const authorization = request.headers.get("Authorization") || "";
  if (!/^Bearer\s+\S+$/i.test(authorization) || !env.AUTH_API) {
    return json({ ok: false, error: "يلزم تسجيل الدخول بحسابك قبل إرسال الطلب." }, 401, origin);
  }
  let accountResponse;
  try {
    accountResponse = await fetch(env.AUTH_API + "/api/auth/me", {
      method: "POST",
      headers: { Authorization: authorization, Accept: "application/json", "Content-Type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(8000)
    });
  } catch {
    return json({ ok: false, error: "تعذر التحقق من حسابك حالياً. حاول مرة ثانية." }, 503, origin);
  }
  if (!accountResponse.ok) {
    return json({ ok: false, error: "انتهت جلسة حسابك. سجّل الدخول من جديد." }, 401, origin);
  }
  const accountData = await accountResponse.json().catch(() => null);
  const customerId = typeof accountData?.customer?.id === "string" ? accountData.customer.id : "";
  if (!customerId) return json({ ok: false, error: "تعذر ربط الطلب بحسابك. سجّل الدخول مجدداً." }, 401, origin);
  const raw = await request.text();
  if (raw.length > 16384) return json({ ok: false, error: "Payload too large" }, 413, origin);

  let body;
  try { body = JSON.parse(raw); }
  catch { return json({ ok: false, error: "Invalid JSON" }, 400, origin); }

  const customer = body && body.customer;
  const items = body && body.items;
  const deliveryFee = body && body.deliveryFee;
  const area = body && typeof body.area === "string" ? body.area.trim() : "";
  const note = body && typeof body.note === "string" ? body.note.trim() : "";

  if (
    !customer ||
    typeof customer.name !== "string" ||
    typeof customer.phone !== "string" ||
    typeof customer.address !== "string" ||
    customer.name.trim().length < 2 ||
    customer.name.length > 120 ||
    !/^07[0-9]{9}$/.test(normalizePhone(customer.phone)) ||
    customer.address.trim().length < 8 ||
    customer.address.length > 500 ||
    (body.note !== undefined && (typeof body.note !== "string" || body.note.length > 500)) ||
    !Array.isArray(items) ||
    items.length < 1 ||
    items.length > 25 ||
    !Number.isInteger(deliveryFee) ||
    ![3000, 5000].includes(deliveryFee)
  ) return json({ ok: false, error: "Invalid order" }, 400, origin);

  const quantities = new Map();
  for (const item of items) {
    if (!item || typeof item.id !== "string" || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 99) {
      return json({ ok: false, error: "Invalid item" }, 400, origin);
    }
    if (!PRODUCTS[item.id]) return json({ ok: false, error: "Unknown product" }, 400, origin);
    const totalQty = (quantities.get(item.id) || 0) + item.qty;
    if (totalQty > 99) return json({ ok: false, error: "Quantity limit exceeded" }, 400, origin);
    quantities.set(item.id, totalQty);
  }

  let subtotal = 0;
  const orderLines = [];
  for (const [id, qty] of quantities.entries()) {
    const product = PRODUCTS[id];
    const amount = product.price * qty;
    subtotal += amount;
    const detail = product.detail ? " (" + product.detail + ")" : "";
    orderLines.push(product.name + detail + " × " + qty + " = " + money(amount) + " د.ع");
  }

  const date = new Date().toISOString().slice(0, 10);
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const ipKey = "react-preview-ip:" + date + ":" + await sha256(ip);
  if (!(await applyRateLimit(env.DB, ipKey, 10))) {
    return json({ ok: false, error: "وصلت للحد اليومي لطلبات المعاينة." }, 429, origin);
  }

  const canonicalItems = Array.from(quantities.entries()).sort(([a], [b]) => a.localeCompare(b));
  const fingerprint = await sha256(JSON.stringify([
    customer.name.trim(), normalizePhone(customer.phone), customer.address.trim(), area, note, deliveryFee, canonicalItems
  ]));
  const duplicateKey = "react-preview-duplicate:" + date + ":" + fingerprint;
  const claimed = await env.DB.prepare(
    "INSERT OR IGNORE INTO customer_rate(chat_id, window_start, count) VALUES(?, ?, 1)"
  ).bind(duplicateKey, new Date().toISOString()).run();
  if (Number(claimed.meta?.changes || 0) !== 1) {
    return json({ ok: false, error: "Duplicate order" }, 409, origin);
  }

  const orderId = "PREVIEW-" + crypto.randomUUID().slice(0, 8).toUpperCase();
  try {
    await env.DB.prepare(
      "INSERT INTO orders(id,status,customer_id,customer_name,customer_phone,customer_address,area,lines_json,subtotal,delivery_fee,total,admin_chat_id,admin_message_id) " +
      "VALUES(?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL)"
    ).bind(
      orderId,
      customerId,
      customer.name.trim(),
      normalizePhone(customer.phone),
      customer.address.trim(),
      area,
      JSON.stringify(orderLines),
      subtotal,
      deliveryFee,
      subtotal + deliveryFee
    ).run();
  } catch (error) {
    await env.DB.prepare("DELETE FROM customer_rate WHERE chat_id = ?").bind(duplicateKey).run();
    throw error;
  }

  return json({ ok: true, orderId, preview: true }, 200, origin);
}

async function listPreviewOrders(request, env, origin, url) {
  if (request.method !== "GET") return json({ ok: false, error: "Method not allowed" }, 405, origin);
  const phone = normalizePhone(url.searchParams.get("phone"));
  if (!/^07[0-9]{9}$/.test(phone)) {
    return json({ ok: false, error: "Invalid Iraqi phone number" }, 400, origin);
  }

  const local = phone.slice(1);
  const variants = [phone, local, "964" + local, "+964" + local];
  const result = await env.DB.prepare(
    "SELECT id, status, lines_json, subtotal, delivery_fee, total, created_at " +
    "FROM orders WHERE customer_phone IN (?, ?, ?, ?) ORDER BY created_at DESC LIMIT 10"
  ).bind(...variants).all();

  const orders = (result.results || []).map((order) => {
    let items = [];
    try {
      const parsed = JSON.parse(order.lines_json || "[]");
      if (Array.isArray(parsed)) items = parsed.filter((line) => typeof line === "string").slice(0, 25);
    } catch { items = []; }
    return {
      id: String(order.id || ""),
      status: String(order.status || "new"),
      items,
      subtotal: Number(order.subtotal || 0),
      deliveryFee: Number(order.delivery_fee || 0),
      total: Number(order.total || 0),
      createdAt: String(order.created_at || "")
    };
  });

  return json({ ok: true, orders, preview: true }, 200, origin);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";

    if (env.PREVIEW_ONLY !== "true") {
      return new Response("Preview worker is not configured", { status: 503 });
    }
    if (!allowed(origin)) return new Response("Origin not allowed", { status: 403 });

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: headersFor(origin)
      });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, service: "dolma-orders-react-preview", isolated: true }, 200, origin);
    }
    if (!env.DB) return json({ ok: false, error: "Preview database unavailable" }, 503, origin);
    if (url.pathname === "/order") return createPreviewOrder(request, env, origin);
    if (url.pathname === "/customer/orders") return listPreviewOrders(request, env, origin, url);
    return json({ ok: false, error: "Not found" }, 404, origin);
  }
};
